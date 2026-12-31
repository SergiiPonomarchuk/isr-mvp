'use strict';
const http=require('node:http');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {makeSandbox,PROJECT}=require('../../functions/sandbox/operations');
const {readers}=require('./read');
const {encode}=require('./responses');
const governance=new Set(['createFollowUp','propose','support','ballot','round']);
const taskCommands=require('../../functions/sandbox/todo').commands;
const commands=Object.freeze({
  visitor:Object.freeze(['profiles','adopt','session','release','renew']),
  participant:Object.freeze([...governance,...taskCommands,'saveProfile','checkMr1','createMr1',
    'findIndependent','joinIndependent','joinMr1','watch','dashboard','detail','post','react']),
  owner:Object.freeze(['closeThread','moderationAudit','exportAudit','previewCorrection','applyCorrection']),
  reviewer:Object.freeze(['contributionEvidence','reviewContribution'])
});
const roles=new Map(Object.entries(commands).flatMap(([role,list])=>list.map(command=>[command,role])));
function authorized(subject,command){
  const role=roles.get(command);
  return role==='participant'||role==='visitor'||(role==='owner'&&subject.owner===true)||
    (role==='reviewer'&&subject.reviewer===true);
}
function service(db,files,origin,identity,runtime=null) {
  if(db.projectId!==PROJECT)throw Error('Unexpected sandbox project.');
  const shared=runtime?.shared;
  const visitors=new Map();
  const signals=require('./signals').signals();
  const call=runtime?.dispatch??makeSandbox(db,Date.now,readers);
  return http.createServer(async(req,res)=>{
    const frame=req.url==='/frame';
    const host=req.headers.host;
    const isHome=req.url==='/';
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; base-uri 'none'; form-action 'none'; "+
      "script-src "+origin+"; style-src "+origin+" 'unsafe-inline'; img-src "+origin+" data:; "+
      (isHome ? "connect-src 'self'; frame-src 'self'; " :
        "connect-src 'none'; ")+(frame?"frame-ancestors 'self'":"frame-ancestors 'none'"));
    function end(code,value) {res.writeHead(code);res.end(value);}
    if('http://'+host!==origin) return end(404);
    if(req.method==='GET' && files.has(req.url)) {
      const type={'.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg'};
      res.setHeader('Content-Type',type[path.extname(req.url)]||'text/html; charset=utf-8');
      return end(200,files.get(req.url));
    }
    if(req.url!=='/reader'||req.method!=='POST'||req.headers.origin!==origin ||
       req.headers['content-type']!=='application/json') return end(403);
    res.setHeader('Content-Type','application/json');
    try {
      let raw='';
      req.setEncoding('utf8');
      for await(const chunk of req) {
        raw+=chunk;
        if(raw.length>65536) return end(413);
      }
      const data=JSON.parse(raw);
      const now=Date.now();
      for(const [key,v] of visitors) if(v.until<=now) visitors.delete(key);
      const command=data?.command;
      const sessionCommand=['enter','identify','exit'].includes(command);
      if(sessionCommand && Object.keys(data).length!==1)return end(403);
      let policyRead=false;
      const subject=await identity.resolve(req,res,command,now,()=>{policyRead=true;});
      if(!subject || subject.until<=Date.now()){
        if(shared&&policyRead)await runtime.record(1);
        if(command==='identify')return end(200,JSON.stringify({view:null}));
        return end(401);
      }
      const {key,uid,name,owner:moderator,reviewer}=subject;
      let visitor=visitors.get(key);
      if(command==='enter'||command==='identify'){
        if(shared)return end(200,JSON.stringify(await shared.identify(subject)??{view:null}));
        if(!visitor){
          visitor={topics:new Map(),until:subject.until,view:randomUUID()};
          visitors.set(key,visitor);
        }
        return end(200,JSON.stringify({view:visitor.view,until:visitor.until}));
      }
      if(shared){
        let reads=1;
        visitor=await shared.resolve(subject,req.headers['x-sandbox-view'],()=>{reads+=2;});
        if(!visitor)await runtime.record(reads);
      }
      if(!visitor || (!shared&&req.headers['x-sandbox-view']!==visitor.view))return end(401);
      const currentView=()=>shared?shared.current({get:doc=>doc.get()},visitor):
        visitors.get(key)===visitor&&visitor.until>Date.now();
      if(command==='exit'){
        if(shared){
          await shared.exit(visitor);
          // A missing or unavailable ledger must never prevent sign-out.
          await runtime.record(3,1).catch(()=>{});
        }
        else visitors.delete(key);
        await identity.exit(req,res,subject);
        return end(200,'{}');
      }
      if(!authorized(subject,command)||(command==='propose'&&!data.proposal)||
        (command==='createFollowUp'&&data.options?.length!==0)){
        if(shared)await runtime.record(3);
        return end(403);
      }
      const privileged=['owner','reviewer'].includes(roles.get(command));
      const auth={uid,epoch:subject.epoch,...(shared?{visitor}:{}),token:{aud:PROJECT,iss:'https://securetoken.google.com/'+PROJECT,
        firebase:{sign_in_provider:'google.com'},name,sandboxModerator:privileged||moderator,
        sandboxAccountOwner:moderator&&!subject.ref}};
      if(data.command==='watch'){
        if(shared){
          const changed=await shared.wait(res,auth,data,async onPolicyRead=>{
            const current=await identity.resolve(req,res,command,Date.now(),onPolicyRead);
            return current?.key===key&&current.until>Date.now();
          });
          if(!res.destroyed)return end(200,encode(command,{changed}));
          return;
        }
        const pending=signals.wait(res,visitor,data,now);
        if(!pending)return end(403);
        const changed=await pending;
        if(res.destroyed)return;
        if(!await currentView())return end(401);
        const current=await identity.resolve(req,res,command,Date.now());
        if(current?.key!==key || current.until<=Date.now())return end(401);
        if(changed){
          const {adoption}=await call(auth,{command:'session'});
          if(!adoption || adoption.leaseId!==data.leaseId)return end(401);
        }
        return end(200,encode(command,{changed}));
      }
      if(!shared && data.command==='support' && data.confirm){
        const pending=visitor.pending?.get(data.operationId);
        if(!pending || pending.topic!==data.topicId || pending.revision!==data.revision ||
          pending.lease!==data.leaseId || pending.until<now) return end(409);
      }
      const version=shared?undefined:signals.version(data.topicId);
      let topic=data.topicId;
      let result;
      result=await call(auth,data);
      if(!shared&&command==='renew')signals.renew(visitor,result);
      if(shared&&data.command==='support'&&result.confirm)await shared.grant(auth,data,now+120000);
      if(!shared&&data.command==='support' && result.confirm){
        visitor.pending ??= new Map();
        for(const [key,value] of visitor.pending)if(value.until<now)visitor.pending.delete(key);
        visitor.pending.set(data.operationId,{topic,revision:data.revision,lease:data.leaseId,until:now+120000});
      }
      if(!shared&&data.command==='release'){visitor.topics.clear();visitor.pending?.clear();}
      if(!shared){
        if(governance.has(data.command) && data.command!=='round' && !result.confirm)signals.change(topic);
        if(data.command==='applyCorrection'&&result.topicId)signals.change(result.topicId);
        if(['joinIndependent','joinMr1'].includes(data.command))signals.change(topic);
        if(taskCommands.includes(data.command) && data.command!=='todo')signals.change(topic);
        if(['post','react','closeThread'].includes(data.command) || result.removed)signals.change(topic);
      }
      if(data.command==='dashboard'){
        // Apply the existing deadline rule only to expired sandbox follow-ups.
        const due=result.entries.filter(e=>e.origin==='sandbox' && e.id.startsWith('follow-') &&
          ['chat','voting'].includes(e.phase) && e.expired);
        for(const e of due) await call(auth,{command:'round',topicId:e.id,leaseId:data.leaseId});
        if(due.length) result=await call(auth,data);
        Object.assign(result,{moderator,reviewer,visitor:subject.ref??null});
      }
      if(['dashboard','detail','moderationAudit','exportAudit','previewCorrection','todo'].includes(data.command)) {
        const {adoption}=await call(auth,{command:'session'});
        if(!adoption || adoption.leaseId!==data.leaseId) return end(401);
        if(data.command==='todo' || data.command==='detail' && ['latest','posts'].includes(data.kind) && !data.after){
          if(shared)await shared.grant(auth,data,adoption.expiresAt);
          else{
            visitor.topics.set(topic,{leaseId:adoption.leaseId,expiresAt:adoption.expiresAt});
            result.version=version;
          }
        }
      }
      if(!shared&&!await currentView())return end(401);
      if(privileged || command==='dashboard'){
        policyRead=false;
        const fresh=await identity.resolve(req,res,command,Date.now(),()=>{policyRead=true;});
        if(shared&&policyRead)await runtime.record(1);
        if(!fresh || fresh.key!==key || fresh.until<=Date.now() ||
          fresh.owner!==moderator || fresh.reviewer!==reviewer)return end(403);
      }
      end(200,encode(command,result));
    } catch(err) {
      if(err.code==='unauthenticated')return end(401);
      if(err.code==='unavailable')return end(503,JSON.stringify({error:'Temporarily unavailable. Retry the same operation.'}));
      if(err.code==='resource-exhausted')return end(429,JSON.stringify({error:'Sandbox operation budget unavailable.'}));
      const stopped=err.code==='failed-precondition' && /adopt|lease/i.test(err.message);
      end(stopped?401:err.code==='already-exists'?409:403,JSON.stringify({error:'Sandbox request refused.'}));
    }
  });
}
module.exports={service,commands,authorized};
