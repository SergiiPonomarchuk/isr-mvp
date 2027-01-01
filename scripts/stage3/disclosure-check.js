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
const {check}=require('./review-build');
const {pair,origin}=require('./review-transport');
const {target}=require('./proof-policy');
const digest=v=>createHash('sha256').update(v).digest('hex');

async function probe(db,reviewEntry,index){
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
  for(const [i,kind] of scenarios.entries()){
    const uid='synthetic-race-'+index+'-'+i, profileId=String(1000+index*100+i);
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
    const request=()=>site.request({uid,context,cookie,iap},{path:'/reader',origin,method:'POST',
      top:true,headers:{host:new URL(origin).host,origin,'content-type':'application/json',
        'x-sandbox-csrf':digest('csrf:'+cookie.secret),'x-sandbox-view':digest('view:'+cookie.secret)},
      raw:JSON.stringify({command:'session'})});
    assert.equal((await request()).value?.adoption?.profileId,profileId);
    intercept={
      epoch:()=>policy.update({epoch:2}),role:()=>policy.update({owner:true}),
      disabled:()=>policy.update({enabled:false}),expired:()=>root.update({until:now-1}),
      logout:()=>root.update({active:false}),lease:()=>lease.update({leaseId:id()}),
      generation:()=>marker.update({version:'different'})
    }[kind];
    const denied=await request();
    assert.equal(intercept,null);
    assert([401,403].includes(denied.status)&&!denied.value&&!denied.cookie,kind);
    if(kind==='generation')await marker.update({version:pinned});
  }
  console.log('Revision',index,'withheld all',scenarios.length,'post-read changes.');
}
async function main(dirs){
  guard({projectId:PROJECT});
  assert.equal(dirs.length,2);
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
