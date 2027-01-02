'use strict';
// Operator-only post-read race. The app cannot choose the identity,
// clock, profile, database or mutation. Require a separate empty copy.
const assert=require('node:assert/strict');
const path=require('node:path');
const {createHash,randomUUID:id}=require('node:crypto');
const {createRequire}=require('node:module');
const {guard,pairedId,day}=require('./cohort-runtime');
const {pinned}=require('./generation');
const {PROJECT}=require('../../functions/sandbox/operations');
const {check,inspect}=require('./review-build');
const {withdrawPaired}=require('./withdraw-access');
const {pair,origin}=require('./review-transport');
const {target}=require('./proof-policy');
const digest=v=>createHash('sha256').update(v).digest('hex');

async function probe(db,reviewEntry,index,peer){
  guard(db);
  const site=reviewEntry(db);
  const marker=db.doc('sandboxPopulationTests/'+pairedId);
  const ledger=db.doc('sandboxCohortBudgets/'+pairedId+'-'+day(Date.now()));
  if(!index){
    assert.equal((await db.listCollections()).length,0);
    await db.batch().create(marker,{version:pinned}).create(ledger,{closed:false,used:[0,0,0]}).commit();
  }
  const execute=db.runTransaction.bind(db);
  let intercept;
  // Inject the change only AFTER the actual session read transaction
  // has finished, before the service is allowed to send its response.
  db.runTransaction=async(...args)=>{
    const result=await execute(...args);
    if(intercept&&result?.adoption?.profileId){
      const change=intercept;
      intercept=null;
      await change();
    }
    return result;
  };
  const scenarios=['epoch','role','disabled','expired','logout','lease','generation'];
  if(peer)scenarios.push('withdrawal');
  for(const [i,kind] of scenarios.entries()){
    const uid='synthetic-race'+index+'x'+i, profileId=String(1000+index*100+i);
    const now=Date.now(),seconds=Math.floor(now/1000);
    const principal=pair(uid),context=id(),leaseId=id();
    const cookie={scope:id(),secret:id()};
    const policy=db.doc('sandboxAccess/'+uid);
    const lease=db.doc('sandboxProfileLeases/'+profileId);
    const root=db.doc('sandboxEntrySessions/'+digest(cookie.secret));
    const binding={profileId,leaseId,expiresAt:now+60000};
    const session={uid,scope:cookie.scope,epoch:1,browser:digest(context),active:true,
      authTime:seconds*1000,until:now+60000};
    const iap={verified:true,sub:principal.subject,iss:target.iapIssuer,
      aud:target.iapAudience,iat:seconds,exp:seconds+120};
    await db.batch().create(policy,principal).create(lease,{uid,...binding})
      .create(db.doc('sandboxAdoptions/'+uid),binding).create(root,session)
      .create(db.doc('users/'+profileId),{displayName:'Example',sandboxEligible:true}).commit();
    const request=(worker=site)=>worker.request({uid,context,cookie,iap},{path:'/reader',origin,method:'POST',
      top:true,headers:{host:new URL(origin).host,origin,'content-type':'application/json',
        'x-sandbox-csrf':digest('csrf:'+cookie.secret),'x-sandbox-view':digest('view:'+cookie.secret)},
      raw:JSON.stringify({command:'session'})});
    assert.equal((await request()).value?.adoption?.profileId,profileId);
    intercept={
      epoch:()=>policy.update({epoch:2}),role:()=>policy.update({owner:true}),
      disabled:()=>policy.update({enabled:false}),expired:()=>root.update({until:now-1}),
      logout:()=>root.update({active:false}),lease:()=>lease.update({leaseId:id()}),
      generation:()=>marker.update({version:'different'}),
      withdrawal:async()=>{
        assert.deepEqual(await withdrawPaired(peer,uid,1),{changed:true,outcome:'released'});
      }
    }[kind];
    const denied=await request();
    assert.equal(intercept,null);
    assert([401,403].includes(denied.status)&&!denied.value&&!denied.cookie,kind);
    if(kind==='generation')await marker.update({version:pinned});
    if(kind==='withdrawal'){
      const other=reviewEntry(peer);
      for(const worker of [other,site]){
        const stale=await request(worker);
        assert.equal(stale.status,401);
        assert(!stale.value&&!stale.cookie);
      }
      const previous=db.doc('sandboxAdoptions/'+uid);
      assert(!(await previous.get()).exists&&!(await lease.get()).exists);
      const next='synthetic-new'+index;
      const replacement={...binding,leaseId:id()};
      const successor=db.doc('sandboxAdoptions/'+next);
      await db.batch().create(lease,{uid:next,...replacement}).create(successor,replacement).commit();
      assert.deepEqual(await withdrawPaired(peer,uid,1),{changed:false,outcome:'released'});
      assert.deepEqual((await lease.get()).data(),{uid:next,...replacement});
      assert.deepEqual((await successor.get()).data(),replacement);
      console.log('Withdrawal withheld the pending response and denied both clients. Replacement intact.');
    }
  }
  console.log(peer?'Optimized':'Revision '+index,'withheld all',scenarios.length,'post-read changes.');
}
async function main(dirs){
  guard({projectId:PROJECT});
  assert.equal(dirs.length,2);
  const refresh=dirs[1]==='--refresh';
  if(refresh||dirs[1]==='--optimized'){
    inspect(dirs[0],refresh?2:1);
    const installed=createRequire(path.resolve(dirs[0],'package.json'));
    const {initializeApp,deleteApp}=installed('firebase-admin/app');
    const {getFirestore}=installed('firebase-admin/firestore');
    const {reviewEntry}=installed('./server/scripts/stage3/shared-entry');
    const apps=['first','second'].map(name=>initializeApp({projectId:PROJECT},name));
    try{
      const [left,right]=apps.map(app=>getFirestore(app));
      await probe(left,reviewEntry,0,right);
      await require('./watch-disclosure').watchRaces(left,right,reviewEntry,
        installed('firebase-admin/firestore').Query);
    }finally{await Promise.all(apps.map(app=>deleteApp(app)));}
    return;
  }
  check(...dirs);
  for(const [index,dir] of dirs.entries()){
    const installed=createRequire(path.resolve(dir,'package.json'));
    const {initializeApp,deleteApp}=installed('firebase-admin/app');
    const {getFirestore}=installed('firebase-admin/firestore');
    const app=initializeApp({projectId:PROJECT});
    try{await probe(getFirestore(app),installed('./server/scripts/stage3/shared-entry').reviewEntry,index);}
    finally{await deleteApp(app);}
  }
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{
  console.error('Disclosure check failed',e.code||e.name,
    e.stack.split('\n').filter(x=>x.includes(' at ')).slice(0,3));
  process.exitCode=1;
});
