'use strict';
// In-memory exercise only. No listener, network verifier, SDK client or real keys.
const {Worker,MessageChannel}=require('node:worker_threads');
const {randomUUID:id}=require('node:crypto');
const {accountIdentity}=require('../stage2/account');
const {commands}=require('../stage2/service');
const {routes}=require('./build');
const {lifetime}=require('./candidate');
const {MAX_STARTS,WATCH_MS}=require('./session-limits');
const origin='https://bilim.invalid';
const project='demo-isr-sandbox';
const cookie='__Host-bilim-';
const shell='<!doctype html><title>Bilim rehearsal</title><p>Consent required before simulated sign-in.</p>';
const headers={'cache-control':'no-store','referrer-policy':'no-referrer',
  'x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"};
const json=(status,value={},extra={})=>({status,body:JSON.stringify(value),
  headers:{...headers,'content-type':'application/json',...extra}});
// The non-secret suffix keeps a late expiry from deleting a newer cookie.
const setCookie=(scope,value,age)=>({'set-cookie':cookie+scope+'='+value+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age});
const denied={error:'unauthenticated'};
const privateCommands=new Set([...commands.participant,...commands.owner,...commands.reviewer]);

function rehearsal(assets,profile=null,reader=null){
  const workers=reader?[]:[0,1].map(()=>new Worker(require.resolve('./access-worker')));
  const grants=new Map(),challenges=new Map(),proofs=new Map(),sessions=new Map();
  const connections=new Set(),leases=new Map();
  function connect(){const ref=id();connections.add(ref);return ref;}
  const attempts=new Map(),watches=new Map(),starts=new Map(),operations=[];
  let now=Date.now(),active=0;
  const auth=accountIdentity({inviteOnly:true,verify:assertion=>assertion,
    access:uid=>grants.get(uid),logout(){}});
  // The driver supplies an authenticated private connection ID separately
  // from HTTP fields. Synthetic proofs are minted only by the fixture.
  function invite(uid,roles={}){
    grants.set(uid,{enabled:true,invited:true,epoch:1,owner:false,reviewer:false,...roles});
  }
  function proof(connection,nonce,uid,patch={}){
    const key=id();
    proofs.set(key,{connection,nonce,epoch:grants.get(uid)?.epoch,assertion:{
      uid,name:'Synthetic visitor',sessionId:id(),verified:true,disabled:false,revoked:false,
      audience:project,issuer:'https://securetoken.google.com/'+project,provider:'google.com',
      invitationEpoch:grants.get(uid)?.epoch,authenticatedAt:now,expiresAt:now+3600000,...patch
    }});
    return key;
  }
  function current(session){
    if(!session||sessions.get(session.key)!==session||session.until<=now)return false;
    const {uid,epoch,owner,reviewer}=session.subject;
    const grant=grants.get(uid);
    return grant?.enabled===true&&grant.invited===true&&grant.epoch===epoch&&
      grant.owner===owner&&grant.reviewer===reviewer;
  }
  function invalidate(session){
    sessions.delete(session.key);
    const held=watches.get(session.subject.uid);
    if(held?.session===session)held.finish(denied);
  }
  function revoke(uid){
    const grant=grants.get(uid);
    grant.enabled=false;
    grant.epoch++;
    leases.delete(uid);
    for(const s of sessions.values())if(s.subject.uid===uid)invalidate(s);
  }
  function advance(ms){
    now+=ms;
    for(const s of sessions.values())if(!current(s))invalidate(s);
    for(const w of watches.values())if(w.until<=now)w.finish({value:false});
  }
  async function login(connection,data){
    const {nonce,proof:key}=data;
    const pending=challenges.get(nonce),ticket=proofs.get(key);
    // Consume synchronously before awaiting verification on either worker.
    challenges.delete(nonce);
    proofs.delete(key);
    if(!pending||pending.until<=now||pending.connection!==connection||
        ticket?.connection!==connection||ticket.nonce!==nonce)return json(401);
    const a=ticket.assertion;
    if(ticket.epoch!==grants.get(a.uid)?.epoch)return json(401);
    if(!Number.isSafeInteger(a.authenticatedAt)||a.authenticatedAt>now||
       now-a.authenticatedAt>300000||!Number.isSafeInteger(grants.get(a.uid)?.epoch))return json(401);
    const subject=await auth.resolve(a,{},'identify',now);
    if(!subject||subject.epoch!==ticket.epoch)return json(401);
    for(const previous of sessions.values())if(previous.connection===connection)invalidate(previous);
    const s={subject,connection,scope:id(),key:id(),view:id(),csrf:id(),until:Math.min(subject.until,now+lifetime)};
    sessions.set(s.key,s);
    if(!current(s)){invalidate(s);return json(401);}
    return json(200,{csrf:s.csrf},setCookie(s.scope,s.key,Math.floor((s.until-now)/1000)));
  }
  function watch(s){
    const uid=s.subject.uid;
    const recent=(starts.get(uid)||[]).filter(t=>t>now-60000);
    if(watches.size>=6||watches.has(uid)||recent.length>=MAX_STARTS)
      return {error:'resource-exhausted'};
    starts.set(uid,[...recent,now]);
    return new Promise(resolve=>watches.set(uid,{session:s,until:now+WATCH_MS,
      finish(result){watches.delete(uid);resolve(result);}}));
  }

  // Minimal lease lifetime model, independent of the shorter login.
  function lease(s){
    const row=leases.get(s.subject.uid);
    return row?.expiresAt>now?row:null;
  }
  function owns(s,data){
    const row=lease(s);
    return !!row&&row.leaseId===data.leaseId;
  }
  // Fake storage. A recorded operation proves dispatch, never a real write.
  async function handle(s,kind,data,hooks){
    if(kind==='exit'){
      invalidate(s);
      if(!hooks.releaseUnavailable&&lease(s)?.leaseId===s.boundLease)leases.delete(s.subject.uid);
      return {};
    }
    if(!current(s))return denied;
    if(kind==='resolve')return {value:data==='enter'?null:s.subject};
    if(kind==='identify'){
      s.boundLease=lease(s)?.leaseId;
      return {value:{view:s.view,until:s.until}};
    }
    if(kind==='view')return {value:data===s.view?{view:s.view}:null};
    if(kind!=='operation')return denied;
    const {command}=data;
    await hooks.beforeCommit?.();
    if(!current(s))return denied;
    if((privateCommands.has(command)||command==='release'||command==='renew')&&!owns(s,data))return denied;
    if(command==='watch')return watch(s);
    if(command==='adopt'&&profile&&data.profileId!==profile.id)return denied;
    operations.push(command);
    if(command==='adopt'){
      s.boundLease=id();
      leases.set(s.subject.uid,{leaseId:s.boundLease,expiresAt:now+1800000,
        ...(profile?{profileId:profile.id,displayName:profile.displayName}:{})});
    }
    if(command==='renew')lease(s).expiresAt=now+1800000;
    if(command==='release')leases.delete(s.subject.uid);
    const adoption=lease(s);
    const result={session:{adoption},adopt:adoption,dashboard:{entries:[]},
      profiles:{profiles:[]},exportAudit:{report:{rows:[]}}};
    if(profile){
      result.profiles.profiles=[{...profile,available:true}];
      Object.assign(result.dashboard,{profile:{...profile,uid:profile.id},names:{},grouped:[],flat:[]});
    }
    return {value:result[command]||{}};
  }

  function dispatch(worker,s,request,hooks){
    const {port1,port2}=new MessageChannel();
    return new Promise((resolve,reject)=>{
      const fail=e=>{port1.close();reject(e);};
      port1.on('message',async({kind,data,status,text})=>{
        try{
          if(kind!=='response')return port1.postMessage(await handle(s,kind,data,hooks));
          port1.close();
          if(request.data.command==='exit'&&status===200)return resolve(json(200,{},setCookie(s.scope,'',0)));
          await hooks.beforeDisclosure?.();
          if(!current(s)||(status===200&&privateCommands.has(request.data.command)&&!owns(s,request.data)))
            return resolve(json(401));
          resolve(json(status,text?JSON.parse(text):{}));
        }catch(e){fail(e);}
      });
      worker.postMessage({port:port2,body:request.raw,view:request.headers['x-sandbox-view']},[port2]);
    });
  }

  async function request(index,connection,req,hooks={}){
    const {method,path,headers:h,raw=''}=req;
    if(![0,1].includes(index)||!connections.has(connection)||req.origin!==origin||
       h.host!=='bilim.invalid'||h.forwarded!==undefined||
       Object.keys(h).some(k=>k.startsWith('x-forwarded-')))return json(403);
    // A delayed logout can leave an invalid cookie beside the new one.
    // Accept exactly one current session for this connection.
    const supplied=String(h.cookie||'').split(/;\s*/).map(part=>
      /^__Host-bilim-([a-f0-9-]{36})=([a-f0-9-]{36})$/.exec(part)).filter(Boolean);
    const matches=[];
    for(const [,scope,key] of supplied){
      const row=sessions.get(key);
      if(current(row)&&row.connection===connection&&row.scope===scope)matches.push(row);
    }
    const valid=matches.length===1;
    const s=valid?matches[0]:null;
    if(method==='GET'){
      if(!valid&&path==='/'){
        const expire=supplied.length===1?setCookie(supplied[0][1],'',0):{};
        return {status:200,body:shell,headers:{...headers,...expire,'content-type':'text/html'}};
      }
      if(!valid||!routes.includes(path)||!assets.has(path))return json(403);
      // Return bytes for inspection only. No trial script executes on the mock origin.
      return {status:200,body:assets.get(path),headers:{...headers,'content-type':'application/octet-stream'}};
    }
    if(method!=='POST'||h.origin!==origin||h['content-type']!=='application/json')return json(403);
    if(Buffer.byteLength(raw)>65536)return json(413);
    let data;
    try{data=JSON.parse(raw);}catch{return json(400);}
    if(!data||Array.isArray(data)||typeof data!=='object')return json(400);
    const keys=Object.keys(data).sort().join(',');
    if(path==='/session/challenge'){
      if(keys!=='consent'||data.consent!==true)return json(403);
      for(const [key,pending] of challenges)if(pending.until<=now)challenges.delete(key);
      const recent=(attempts.get(connection)||[]).filter(t=>t>now-60000);
      if(recent.length>=6)return json(429);
      attempts.set(connection,[...recent,now]);
      const nonce=id();
      challenges.set(nonce,{connection,until:now+60000});
      return json(200,{nonce});
    }
    if(path==='/session/login'&&keys==='nonce,proof')return login(connection,data);
    if(!valid)return json(401);
    // A new top document can restore the in-memory CSRF value after reload.
    if((profile||reader)&&path==='/session/context'&&keys==='')return json(200,{csrf:s.csrf,scope:s.scope});
    if(path!=='/reader'||typeof data.command!=='string')return json(403);
    if(h['x-sandbox-csrf']!==s.csrf)return json(403,{},{'x-sandbox-reset':'1'});
    const exit=data.command==='exit';
    if(active>=(exit?16:14))return json(429);
    active++;
    try{
      if(!reader)return await dispatch(workers[index],s,{raw,data,headers:h},hooks);
      // The isolated driver selects the worker and identity. Only the
      // authenticated command and view cross into the disposable service.
      const result=await reader(s.subject.uid,data,h['x-sandbox-view'],s.subject.epoch,index);
      if(exit&&result.status===200){
        invalidate(s);
        return json(200,{},setCookie(s.scope,'',0));
      }
      if(!current(s))return json(401);
      return json(result.status,result.value);
    }
    finally{active--;}
  }
  return {connect,request,invite,proof,revoke,advance,grants,watches,operations,
    get now(){return now;},get active(){return active;},
    async close(){
      for(const s of sessions.values())invalidate(s);
      await Promise.all(workers.map(w=>w.terminate()));
    }};
}
module.exports={rehearsal,origin,shell};
