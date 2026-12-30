'use strict';
// Independent servers, one disposable emulator, synthetic identities only.
// Fault injection travels over private parent/child IPC, never the HTTP API.
const assert=require('node:assert/strict');
const {fork}=require('node:child_process');
const {once}=require('node:events');
const {randomUUID}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {PROJECT}=require('../../functions/sandbox/operations');
const {sourceVersion}=require('../stage2/profile');
const {accountIdentity}=require('../stage2/account');
const {service}=require('../stage2/service');
const {day,runtime,guard}=require('./cohort-runtime');
const {hash}=require('../../functions/context-review');
// A future Pacific boundary keeps the synthetic lease valid under the real
// HTTP watch clock while the worker clock advances across midnight.
const midnight=Date.parse('2031-01-02T08:00:00Z');
const uid='test-reviewer';
const role=()=>({enabled:true,invited:true,epoch:1,reviewer:true,owner:false});
const access=db=>db.collection('sandboxAccess').doc(uid);
const fresh=()=>({used:[0,0,0],closed:false});
const project=()=>{guard({projectId:PROJECT});return initializeApp({projectId:PROJECT});};

async function child(db,runId,port){
  guard(db);
  assert([15169,15170].includes(port));
  const origin='http://127.0.0.1:'+port;
  const cookie='exercise='+randomUUID();
  let clock=midnight-120000,stopAt,resume,view,active=true;
  const session={verified:true,uid,name:'Test reviewer',sessionId:runId,expiresAt:Date.now()+600000,
    revoked:false,disabled:false,audience:PROJECT,issuer:'https://securetoken.google.com/'+PROJECT,provider:'google.com'};
  const otherCookie='exercise='+randomUUID();
  const other={...session,uid:'test-neighbor',name:'Test neighbor',sessionId:randomUUID()};
  const authority=accountIdentity({
    verify:req=>req.headers.cookie===otherCookie?other:active&&req.headers.cookie===cookie?session:null,
    access:async id=>(await db.collection('sandboxAccess').doc(id).get()).data(),
    logout:()=>{active=false;},inviteOnly:true
  });
  const controls={
    requirePolicy:true,
    listening(){
      if(stopAt==='listening'){stopAt=null;process.send({stage:'listening'});}
    },
    async pause(stage){
      if(stopAt==='rollback'&&stage==='staged')throw Error('Injected rollback');
      if(stage!==stopAt)return;
      stopAt=null;
      await new Promise(resolve=>{resume=resolve;process.send({stage});});
    }
  };
  const identity={...authority,async resolve(...args){
    const subject=await authority.resolve(...args);
    // Signal that a watch passed its initial lookup. The second lookup
    // must still see a revocation even if the local version has changed.
    if(args[2]==='watch')await controls.pause('watch-authorized');
    return subject;
  }};
  const rt=runtime(db,runId,()=>clock,false,controls);
  const server=service(db,new Map(),origin,identity,rt).listen(port,'127.0.0.1');
  await once(server,'listening');
  process.on('message',async msg=>{
    if(msg.time!==undefined)clock=msg.time;
    if(msg.independent)session.sessionId=randomUUID();
    if(msg.resume){resume();return;}
    stopAt=msg.at;
    try{
      const response=await fetch(origin+'/reader',{method:'POST',
        headers:{origin,cookie:msg.second?otherCookie:cookie,'x-sandbox-view':msg.view??view??'','content-type':'application/json',connection:'close'},
        body:JSON.stringify(msg.data),signal:AbortSignal.timeout(110000)});
      const raw=await response.text();
      const result=raw?JSON.parse(raw):{};
      if(msg.data.command==='identify'&&!msg.second)view=result.view;
      process.send({status:response.status,result});
    }catch{process.send({status:0});}
  });
  process.send({ready:true});
  await once(process,'disconnect');
  server.close();
}

async function launch(id,port,children){
  const proc=fork(__filename,[id,String(port)],{windowsHide:true,execArgv:[]});
  children.add(proc);
  function exchange(message){
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>fail('timeout'),120000);
      const clear=()=>{clearTimeout(timer);proc.off('message',done);proc.off('exit',fail);};
      function done(value){clear();resolve(value);}
      function fail(code){clear();reject(Error('Worker unavailable '+code));}
      proc.once('message',done);
      proc.once('exit',fail);
      if(message)proc.send(message);
    });
  }
  assert((await exchange()).ready);
  async function send(data,status=200,extra={}){
    const reply=await exchange({data,...extra});
    assert.equal(reply.status,status,data.command+' HTTP '+reply.status);
    return reply.result;
  }
  const identify=()=>send({command:'identify'});
  const {view}=await identify();
  assert(view);
  return {proc,view,send,identify,exchange,
    pause:async(data,at)=>assert.equal((await exchange({data,at})).stage,at),
    async kill(){
      const exited=once(proc,'exit');
      proc.kill('SIGKILL');
      await exited;
      children.delete(proc);
    }};
}

async function fixture(db){
  const id='worker-round',taskId=hash(id);
  const user=db.doc('users/1');
  const task=db.doc('sandboxRounds/'+id+'/tasks/'+taskId);
  const completedAt=new Date(midnight-150000).toISOString();
  await db.batch().create(user,{uid:1,displayName:'Synthetic reviewer',sandboxEligible:true})
    .create(access(db),role())
    .create(db.doc('sandboxAccess/test-neighbor'),{...role(),reviewer:false})
    .create(db.doc('users/2'),{uid:2,displayName:'Synthetic neighbor',sandboxEligible:true})
    .create(db.doc('microcommunity_members/'+id+'_2'),{microcommunity_id:id,user_id:2})
    .create(db.doc('microcommunities/'+id),{microcommunity_id:id,issue_id:id})
    .create(db.doc('microcommunity_members/'+id+'_1'),{microcommunity_id:id,user_id:1})
    .create(db.doc('sandboxRounds/'+id),{sourceId:id,members:['1','2'],phase:'approved',result:{winner:0}})
    .create(task,{step:'Repair',results:'Done',marks:[],in_charge_uid:'2',status:'done',completedAt})
    .create(db.doc('sandboxActivity/completion'),{kind:'task.completeTask',targetPath:task.path,
      accountUid:'other',profileId:'2',changes:{completedAt}}).commit();
  return {target:{topicId:id,taskId},source:sourceVersion(await user.get())};
}

async function discussionChecks(db,c,d,leaseId,target){
  const topicId='follow-'+randomUUID();
  await db.doc('sandboxRounds/'+topicId).create(require('../../functions/sandbox/rounds').newRound(
    target.topicId,{'1':40,'2':60},'Discussion',[],midnight-120000,{author:'1',location:'Bilim',description:'Test'}));
  const second={second:true};
  second.view=(await d.send({command:'identify'},200,second)).view;
  const other=await d.send({command:'adopt',profileId:'2'},200,second);
  const author=(command,fields)=>d.send({command,leaseId:other.leaseId,topicId,
    operationId:randomUUID(),...fields},200,second);
  const detail={command:'detail',kind:'latest',topicId,leaseId};
  async function listen(version,change){
    const data={command:'watch',topicId,leaseId,version};
    assert.equal((await c.exchange({data,at:'listening'})).stage,'listening');
    const delivered=c.exchange();
    const result=await change();
    const marker=await db.doc('sandboxTopicVersions/'+hash(topicId)).get();
    assert.equal(marker.get('version'),version+1,'Mutation must increment the topic counter');
    assert.deepEqual(await delivered,{status:200,result:{changed:true}});
    return result;
  }
  assert.equal((await c.send(detail)).version,0);
  const operationId=randomUUID();
  const post=()=>author('post',{operationId,text:'Repair the entrance'});
  const first=await listen(0,post);
  assert.equal((await post()).id,first.id);
  assert.equal((await c.send(detail)).version,1);
  await listen(1,()=>author('post',{text:'Ramp repair',parentID:first.id}));
  const updated=await c.send(detail);
  assert.equal(updated.rows.length,2);
  assert.equal(updated.version,2);
  assert.deepEqual((await db.doc('sandboxTopicVersions/'+hash(topicId)).get()).data(),{version:2});
  await d.send({command:'release',leaseId:other.leaseId},200,second);
  console.log('Two accounts across processes, message, duplicate, reply and private refresh passed.');
}

async function coordinationChecks(db,id,c,d,leaseId,target,receipts){
  await discussionChecks(db,c,d,leaseId,target);
  const {view}=await c.identify();
  await d.identify();
  assert.equal((await d.send({command:'session'},200,{view})).adoption.leaseId,leaseId);
  await d.send({command:'session'},401,{view:randomUUID()});
  const topicId='follow-'+hash(id);
  const round=db.doc('sandboxRounds/'+topicId);
  const versions=db.collection('sandboxTopicVersions').doc(hash(topicId));
  await round.create(require('../../functions/sandbox/rounds').newRound(target.topicId,
    {'1':40,'2':60},'Exercise',['Repair'],midnight-120000,{author:'1',location:'Bilim',description:'Test'}));
  const support={command:'support',topicId,operationId:randomUUID(),revision:0,leaseId,confirm:false};
  const confirm={...support,confirm:true};
  const detail={command:'detail',kind:'latest',topicId,leaseId};
  const initial=await c.send(detail);
  assert.equal(initial.version,0);
  const watch={command:'watch',topicId,leaseId,version:initial.version};
  assert((await c.send(support)).confirm);
  const prompts=await db.collectionGroup('pending').get();
  assert.equal(prompts.size,1);
  await prompts.docs[0].ref.update({until:Date.now()-1});
  await d.send(confirm,409,{view});
  assert((await c.send(support)).confirm);
  await d.send(confirm,403,{view,at:'rollback'});
  assert.equal(await receipts(support),0);
  await d.send(confirm,409);
  await d.send({...confirm,operationId:randomUUID()},409,{view});
  await d.send({...confirm,revision:1},409,{view});
  await d.send({...confirm,leaseId:randomUUID()},409,{view});
  await d.send(watch,403);
  await d.send({...watch,topicId:'another'},403,{view});
  assert.equal((await round.get()).get('revision'),0);
  assert(!(await versions.get()).exists);

  // Register on C. A confirmation prepared on C commits on D. Even if D
  // dies before sending the reply, C must see the committed version.
  assert.equal((await c.exchange({data:watch,at:'listening'})).stage,'listening');
  const delivered=c.exchange();
  assert.equal((await d.exchange({data:confirm,at:'committed',view})).stage,'committed');
  const reply=await delivered;
  assert.equal(reply.status,200);
  assert.deepEqual(reply.result,{changed:true});
  await d.kill();
  assert.deepEqual((await versions.get()).data(),{version:1});
  assert.equal((await round.get()).get('revision'),1);
  assert.equal(await receipts(support),1);
  assert.equal((await c.send(detail)).version,1);
  return {view,confirm,watch,detail,versions};
}

async function afterRestart(db,c,d,{view,confirm,watch,detail,versions}){
  await d.send(confirm,200,{view});
  assert.deepEqual((await versions.get()).data(),{version:1});
  assert.deepEqual(await d.send(watch,200,{view}),{changed:true});
  const latest=await d.send(detail,200,{view});
  assert.equal(latest.version,1);
  const live={...watch,version:latest.version};
  assert.equal((await c.exchange({data:live,at:'listening'})).stage,'listening');
  const denied=c.exchange();
  await access(db).update({enabled:false,epoch:6});
  assert.equal((await denied).status,401);
  await access(db).update({...role(),epoch:7});
  await c.identify();
  await c.send(detail);
  await c.pause(watch,'watch-authorized');
  await access(db).update({enabled:false,epoch:8});
  const withheld=await c.exchange({resume:true});
  assert([401,403].includes(withheld.status)&&!withheld.result.changed);
  await d.send({command:'session'},401);
  await access(db).update({...role(),epoch:9});
  await d.send({command:'session'},401,{view});
  await c.identify();
  await d.identify();
  console.log('Cross-worker view, confirmation, live and late notification, restart, replay and revocation passed.');
}

async function run(db,children){
  guard(db);
  assert.equal((await db.listCollections()).length,0,'Use an empty disposable sandbox');
  const {target,source}=await fixture(db);
  const id=randomUUID();
  const ledger=ms=>db.doc('sandboxCohortBudgets/'+id+'-'+day(ms));
  const gate=ledger(midnight-1);
  await gate.create(fresh());
  const [a,b]=await Promise.all([15169,15170].map(port=>launch(id,port,children)));
  assert.notEqual(a.proc.pid,b.proc.pid);
  const session={command:'session'};
  await a.send(session,429,{time:midnight});
  assert(!(await ledger(midnight).get()).exists);
  await a.send(session,200,{time:midnight-120000});
  const {leaseId}=await a.send({command:'adopt',profileId:'1'});
  const edit=db.doc('sandboxProfileEdits/1');
  const op=revision=>({command:'saveProfile',operationId:randomUUID(),leaseId,group:'values',
    revision,source,values:{values_description:'Offline revision '+(revision+1)}});
  const receipts=async data=>(await db.collection('sandboxActivity').where('operationId','==',data.operationId).get()).size;
  const used=async()=> (await gate.get()).get('used');
  if(process.argv.includes('--sessions')){
    const state=await coordinationChecks(db,id,a,b,leaseId,target,receipts);
    const restarted=await launch(id,15170,children);
    await afterRestart(db,a,restarted,state);
    await logout(db,a,restarted,leaseId,gate,state.detail);
    return;
  }
  const first=op(0);
  await gate.update({used:[39545,100,0]});
  const pair=[a,b];
  const race=await Promise.all(pair.map(w=>w.exchange({data:first,at:'reserved'})));
  const index=race.findIndex(x=>x.stage==='reserved');
  assert(index>=0,'No winner '+race.map(x=>x.status));
  const winner=pair[index],peer=pair[1-index];
  assert.equal(race[1-index].status,429);
  const liability=await used();
  assert(liability[0]>=39800&&liability[1]>=132);
  await winner.kill();
  assert(!(await edit.get()).exists);
  assert.equal(await receipts(first),0);
  await peer.send(first,429);
  assert.equal((await peer.send(session)).adoption.leaseId,leaseId);
  console.log('Two processes, one admission, lost worker charged, recovery session passed.');

  // A different synthetic budget scenario, never a reset of an operational ledger.
  await gate.set(fresh());
  const replacement=await launch(id,index===0?15169:15170,children);
  await replacement.send(session,200,{view:winner.view});
  const previousUsage=await used();
  await replacement.pause(first,'staged');
  await replacement.kill();
  assert.deepEqual(await used(),[previousUsage[0]+255,previousUsage[1]+32,previousUsage[2]+4]);
  assert(!(await edit.get()).exists);
  assert.equal(await receipts(first),0);
  // A killed client cannot release the transaction lock. Wait for expiry,
  // re-admitting only the same idempotent operation under a fresh reservation.
  for(let attempt=0;;attempt++){
    const previous=await used();
    const replay=await peer.exchange({data:first});
    if(replay.status===200){assert(replay.result.saved);break;}
    assert.equal(replay.status,503);
    assert.deepEqual(await used(),[previous[0]+255,previous[1]+32,previous[2]+4]);
    assert(attempt<6,'Staged transaction did not release its lock');
    console.log('Interrupted transaction still locked, retry under a fresh reservation',attempt+1);
    await new Promise(resolve=>setTimeout(resolve,3000));
  }
  assert.equal(await receipts(first),1);
  assert.equal((await edit.get()).get('revision'),1);
  console.log('Killed before commit. Retry made one edit and one receipt.');

  const next=op(1);
  const start=await used();
  await peer.pause(next,'committed');
  await peer.kill();
  assert.deepEqual(await used(),[start[0]+255,start[1]+32,start[2]+4]);
  assert.equal(await receipts(next),1);
  const stamp=(await edit.get()).updateTime;
  const [c,d]=await Promise.all([15169,15170].map(port=>launch(id,port,children)));
  assert((await c.send(next)).saved);
  assert((await d.send(next)).saved);
  assert.equal(await receipts(next),1);
  assert((await edit.get()).updateTime.isEqual(stamp));
  assert.equal((await edit.get()).get('revision'),2);
  console.log('Lost reply after commit. Both restarted workers replayed the same receipt.');

  const ask={command:'contributionEvidence',...target,leaseId};
  const {sourceHash}=await c.send(ask);
  const review={...ask,command:'reviewContribution',sourceHash,operationId:randomUUID(),
    evidence:'Independent observation',effects:[{item:'1.1.1.a',score:40,reason:'Access improved'}],
    operands:{time_hours:1,experience_normal:1,experience_person:1,experience_min:1,result:1}};
  const policy=access(db);
  const reviews=db.collection('sandboxContributionReviews');
  await c.pause(review,'reserved');
  await policy.update({reviewer:false,epoch:2});
  assert.equal((await c.exchange({resume:true})).status,403);
  await d.send(ask,401);
  assert.equal(await receipts(review),0);
  assert((await reviews.get()).empty);
  await d.identify();
  await d.send(ask,403);
  await policy.update({reviewer:true,epoch:3});
  await d.identify();
  await d.pause(ask,'committed');
  await policy.update({reviewer:false,epoch:4});
  const denied=await d.exchange({resume:true});
  assert.equal(denied.status,403);
  assert.deepEqual(Object.keys(denied.result),['error']);
  await policy.update({reviewer:true,epoch:5});
  await c.identify();
  assert((await c.send(review)).reviewed);
  assert.equal(await receipts(review),1);
  assert.equal((await reviews.get()).size,1);
  console.log('Revoked after admission and before private response. Stale tab denied, regrant verified.');

  const state=await coordinationChecks(db,id,c,d,leaseId,target,receipts);
  const restarted=await launch(id,15170,children);
  await afterRestart(db,c,restarted,state);

  const third=op(2);
  await c.pause(third,'staged');
  assert.equal((await c.exchange({resume:true,time:midnight})).status,429);
  assert.equal(await receipts(third),0);
  await c.send(session,429);
  const tomorrow=ledger(midnight);
  assert(!(await tomorrow.get()).exists);
  await tomorrow.create(fresh());
  const prior=await used();
  assert((await c.send(third)).saved);
  assert.deepEqual(await used(),prior);
  await restarted.send(session,200,{time:midnight});
  await logout(db,c,restarted,leaseId,tomorrow,state.detail);
  assert.equal((await edit.get()).get('revision'),3);
  console.log('Midnight, missing ledger, exhaustion and sign-out passed.');
}

async function logout(db,c,d,leaseId,tomorrow,detail){
  const session={command:'session'};
  const {version}=await d.send(detail);
  const watch={command:'watch',leaseId,topicId:detail.topicId,version};
  assert.equal((await d.exchange({data:watch,at:'listening'})).stage,'listening');
  const closed=d.exchange();
  const oldView=(await c.identify()).view;
  await tomorrow.update({closed:true});
  await c.send(detail,429);
  assert.equal((await c.send(session)).adoption.leaseId,leaseId);
  await tomorrow.update({used:[40000,16000,16000]});
  await c.send(session,429);
  await c.send({command:'exit'});
  await c.send(session,401);
  assert.equal((await closed).status,401);
  await d.send(session,401);
  await d.send({command:'identify'},429);
  // A separate budget scenario verifies the tombstone after reopening.
  await tomorrow.set(fresh());
  assert.equal((await d.identify()).view,null);
  // A new login for the same UID must not inherit the old view or logout.
  const independent=await d.send({command:'identify'},200,{independent:true});
  assert(independent.view);
  await d.send(session,401,{view:oldView});
  await d.send(session,200,{view:independent.view});
  console.log('Logout cancelled the other worker watch and blocked re-identification.');
}

async function main(){
  const app=project(),db=getFirestore(app),children=new Set();
  try{
    if(process.send)await child(db,process.argv[2],Number(process.argv[3]));
    else await run(db,children);
  }finally{
    await Promise.all([...children].map(async proc=>{
      if(proc.exitCode!==null||proc.signalCode!==null)return;
      const done=once(proc,'exit');
      proc.kill();
      await done;
    }));
    await deleteApp(app);
  }
}
main().catch(error=>{
  console.error(error.message.slice(0,120),error.stack.split('\n').filter(line=>line.includes(' at ')).slice(0,3));
  process.exitCode=1;
  if(process.connected)process.disconnect();
});
