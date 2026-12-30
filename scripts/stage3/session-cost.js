'use strict';
// Run alone on a fresh disposable emulator. Observe SDK operations independently
// of the candidate's quota ledger. Never log headers, IDs or returned documents.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore,Query}=require('firebase-admin/firestore');
const {PROJECT}=require('../../functions/sandbox/operations');
const {hash}=require('../../functions/context-review');
const {accountIdentity}=require('../stage2/account');
const {service}=require('../stage2/service');
const {guard,runtime}=require('./cohort-runtime');

function observe(db){
  const totals=[0,0,0];
  const restore=[];
  function hook(obj,key,wrap){
    const original=obj[key];
    const own=Object.hasOwn(obj,key);
    obj[key]=wrap(original);
    restore.push(()=>{if(own)obj[key]=original;else delete obj[key];});
  }
  const doc=Object.getPrototypeOf(db.doc('sandboxAccess/example'));
  hook(db,'getAll',fn=>async function(...args){
    const rows=await fn.apply(this,args);
    totals[0]+=rows.length;
    return rows;
  });
  // Non-transactional directory scans use Query.get(). Ignore the separate
  // fixture client even though both clients share the same SDK prototypes.
  hook(Query.prototype,'get',fn=>async function(...args){
    const page=await fn.apply(this,args);
    if(this.firestore===db)totals[0]+=Math.max(1,page.size);
    return page;
  });
  hook(doc,'onSnapshot',fn=>function(accept,...rest){
    return fn.call(this,row=>{if(this.firestore===db)totals[0]++;accept(row);},...rest);
  });
  hook(doc,'set',fn=>function(...args){
    if(this.firestore===db)totals[1]++;
    return fn.apply(this,args);
  });
  hook(db,'runTransaction',fn=>function(work,options){
    return fn.call(this,tx=>work(new Proxy(tx,{get(target,k){
      if(['get','getAll'].includes(k))return async(...args)=>{
        const rows=await target[k](...args);
        totals[0]+=Array.isArray(rows)?rows.length:Math.max(1,rows.size??1);
        return rows;
      };
      if(['set','update','delete','create'].includes(k))return (...args)=>{
        totals[k==='delete'?2:1]++;
        return target[k](...args);
      };
      throw Error('Unexpected transaction method');
    }})),options);
  });
  return {totals,close:()=>restore.reverse().forEach(f=>f())};
}

async function run(db,servers){
  guard(db);
  assert.equal((await db.listCollections()).length,0);
  const id=randomUUID(),uid='bench',topicId='follow-'+id;
  const access=db.doc('sandboxAccess/'+uid);
  const version=db.doc('sandboxTopicVersions/'+hash(topicId));
  const login={verified:true,uid,name:'Offline visitor',sessionId:id,expiresAt:Date.now()+600000,
    revoked:false,disabled:false,audience:PROJECT,issuer:'https://securetoken.google.com/'+PROJECT,provider:'google.com'};
  const cookie='exercise='+randomUUID();
  const authority=accountIdentity({verify:req=>req.headers.cookie===cookie?login:null,access:async()=>(await access.get()).data(),
    inviteOnly:true,logout:()=>{}});
  let listening=0;
  const controls={requirePolicy:true,listening(){listening++;}};
  let time=Date.parse('2031-01-02T12:00:00Z');
  const clients=[];
  for(const port of [15169,15170]){
    const rt=runtime(db,id,()=>time,false,controls);
    const origin='http://127.0.0.1:'+port;
    const server=service(db,new Map(),origin,authority,rt).listen(port,'127.0.0.1');
    servers.push(server);
    await once(server,'listening');
    clients.push({rt,async send(data,view='',expected=200){
      const response=await fetch(origin+'/reader',{method:'POST',headers:{origin,cookie,'x-sandbox-view':view,
        'content-type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(115000)});
      assert.equal(response.status,expected,data.command+' HTTP '+response.status);
      const body=await response.text();
      return body?JSON.parse(body):{};
    }});
  }
  const [a,b]=clients;
  const gate=a.rt.ledger();
  await db.batch().create(gate,{used:[0,0,0],closed:false})
    .create(access,{epoch:1,enabled:true,invited:true})
    .create(db.doc('users/1'),{uid:1,displayName:'Visitor',sandboxEligible:true})
    .create(db.doc('microcommunities/topic'),{microcommunity_id:'topic',issue_id:'topic'})
    .create(db.doc('microcommunity_members/topic_1'),{microcommunity_id:'topic',user_id:1})
    .create(db.doc('sandboxRounds/'+topicId),require('../../functions/sandbox/rounds').newRound(
      'topic',{'1':100},'Discussion',[],time,{author:'1',location:'Bilim',description:'Test'})).commit();
  async function measure(name,work){
    const before=(await gate.get()).get('used');
    const tracker=observe(db);
    let result;
    try{result=await work();}finally{tracker.close();}
    const delta=(await gate.get()).get('used').map((v,i)=>v-before[i]);
    console.log(name,JSON.stringify({observed:tracker.totals,ledger:delta}));
    if(a.rt.cleanup)assert.deepEqual(delta,tracker.totals,name);
    return result;
  }
  const identify=async()=> (await a.send({command:'identify'})).view;
  const first=await measure('First login',identify);
  const views=[first,await identify(),await identify(),await identify()];
  const {leaseId}=await a.send({command:'adopt',profileId:'1'},first);
  await measure('Check session',()=>b.send({command:'session'},first));
  const detail={command:'detail',kind:'latest',topicId,leaseId};
  for(const view of views)assert.equal((await b.send(detail,view)).version,0);
  const watch={command:'watch',leaseId,topicId,version:0};
  assert.deepEqual(await measure('Quiet watch',()=>a.send(watch,first)),{changed:false});
  listening=0;
  await measure('Three tabs',async()=>{
    const tabs=views.slice(0,3).map((view,i)=>clients[i%2].send(watch,view));
    const change=async()=>{
      for(let i=0;listening<3;i++){assert(i<400,'Tabs did not open');await delay(25);}
      // Fixture event via batch outside document/transaction probes.
      await db.batch().set(version,{version:1}).commit();
    };
    const results=await Promise.all([...tabs,change()]);
    for(const row of results.slice(0,3))assert.deepEqual(row,{changed:true});
  });
  await measure('Six reconnects',async()=>{
    for(let i=0;i<6;i++)assert.deepEqual(await clients[i%2].send(watch,first),{changed:true});
  });
  if(a.rt.cleanup){
    await require('./session-expiry-trial').exercise({db,a,b,views,watch,gate,measure,login});
    // Under an independent login test a quiet watch near the Pacific boundary.
    login.sessionId=randomUUID();
    const view=await identify();
    const {version}=await a.send(detail,view);
    time=Date.parse('2031-01-03T08:00:00Z')-500;
    // The original synthetic adoption must still be valid on the worker clock.
    const binding=db.doc('sandboxAdoptions/'+login.uid);
    const lease=db.doc('sandboxProfileLeases/1');
    const expiresAt=time+60000;
    await db.batch().update(binding,{expiresAt}).update(lease,{expiresAt}).commit();
    await gate.update({watches:{}});
    const start=Date.now();
    assert.deepEqual(await b.send({...watch,version},view),{changed:false});
    assert(Date.now()-start<35000);
    time+=500;
    await a.send({...watch,version},view,429);
    console.log('Quiet watch shortened at midnight and refused without a new ledger.');
  }
}
async function main(){
  guard({projectId:PROJECT});
  const app=initializeApp({projectId:PROJECT}),servers=[];
  try{await run(getFirestore(app),servers);}
  finally{
    for(const server of servers){server.close();server.closeAllConnections();}
    await deleteApp(app);
  }
}
module.exports={observe};
if(require.main===module)main().catch(e=>{console.error(e.message.slice(0,100),e.stack.split('\n').slice(1,4));process.exitCode=1;});
