'use strict';
// Run only against a new empty disposable emulator. No browser or provider login.
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {setTimeout:wait}=require('node:timers/promises');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {guard,day}=require('./cohort-runtime');
const {namespace,lifetime}=require('./candidate');
const {pinned}=require('./generation');
const {PROJECT}=require('../../functions/sandbox/operations');
const {build}=require('./build');
const {withdrawAccess,reinviteAccess}=require('./withdraw-access');
const {hash,ports,start,send,stopWorkers}=require('./trial-workers');

const uid='demo-return',profileId='4186';
function login(invitationEpoch){
  const cookie='bilim='+randomBytes(32).toString('hex');
  const record={uid,digest:hash(cookie),issued:Date.now()};
  if(invitationEpoch!==undefined)record.invitationEpoch=invitationEpoch;
  return {cookie,record};
}
async function views(v){
  return Promise.all(ports.map(async port=>{
    const response=await send(v,{command:'identify'},'',port);
    assert(response.status===200&&response.value.view);
    return response.value.view;
  }));
}

async function run(){
  guard({projectId:PROJECT});
  const dirs=process.argv.slice(2).map(dir=>fs.realpathSync(dir));
  assert.equal(new Set(dirs).size,2);
  assert.equal(dirs.length,2);
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'bilim-return-'));
  const app=initializeApp({projectId:PROJECT});
  try{
    const out=path.join(temp,'trial');
    const m=build(out,'trial',15169);
    const manifest=fs.readFileSync(path.join(out,'manifest.json'));
    for(const dir of dirs){
      assert(manifest.equals(fs.readFileSync(path.join(dir,'manifest.json'))));
      for(const [file,digest] of Object.entries(m.server))
        assert(hash(fs.readFileSync(path.join(dir,'server',file)))===digest);
    }
    const db=getFirestore(app);
    guard(db);
    assert.equal((await db.listCollections()).length,0);
    const grant=db.doc('sandboxAccess/'+uid),profile=db.doc('users/'+profileId);
    const lease=db.doc('sandboxProfileLeases/'+profileId),binding=db.doc('sandboxAdoptions/'+uid);
    const ledger=db.doc('sandboxCohortBudgets/'+namespace+'-'+day(Date.now()));
    const batch=db.batch();
    batch.create(db.doc('sandboxPopulationTests/'+namespace),{version:pinned});
    batch.create(ledger,{used:[0,0,0],closed:false});
    batch.create(profile,{uid:profileId,displayName:'Bilim Example',sandboxEligible:true});
    batch.create(grant,{invited:true,enabled:true,epoch:1,owner:true,reviewer:true});
    await batch.commit();
    const original=(await profile.get()).updateTime;
    const startPair=async(...people)=>{
      for(const [i,port] of ports.entries())await start(dirs[i],port,manifest,people.map(v=>v.record));
    };
    const counts=async()=>[(await db.collection('sandboxWorkerSessions').get()).size,
      (await db.collectionGroup('views').get()).size];
    const old=login(),unused=login(1);
    await startPair(old,unused);
    const previous=await views(old);
    const initial=await send(old,{command:'adopt',profileId},previous[0],ports[1]);
    assert(initial.status===200&&initial.value.leaseId);
    const leaseId=initial.value.leaseId;
    assert((await send(old,{command:'session'},previous[1],ports[0])).value.adoption.leaseId===leaseId);
    assert.deepEqual(await withdrawAccess(db,uid,1),{changed:true,outcome:'released'});
    assert(!(await binding.get()).exists&&!(await lease.get()).exists);
    const denied=async(...people)=>{
      const before=await counts();
      for(const port of ports){
        for(const v of people){
          const r=await send(v,{command:'identify'},'',port);
          assert(r.status===200&&r.value.view===null);
        }
        for(const view of previous)assert.equal((await send(old,{command:'session'},view,port)).status,401);
      }
      assert.deepEqual(await counts(),before);
    };
    await denied(old,unused);
    // Even a matching generation must fail if issued before the grant committed.
    const early=login(3);
    const attempts=await Promise.all([reinviteAccess(db,uid,2),reinviteAccess(db,uid,2)]);
    assert.deepEqual(attempts.map(a=>a.outcome).sort(),['reinvited','stale']);
    const current=await grant.get();
    assert(current.get('epoch')===3&&!current.get('owner')&&!current.get('reviewer'));
    const cutoff=current.get('reinvitedAt').toMillis();
    assert(early.record.issued<=cutoff);
    await denied(old,unused);
    console.log('Withdrawal and competing re-invitations passed. Both workers rejected old views and logins.');
    await stopWorkers();
    // The test verifier accepts an immutable login table at startup only.
    await wait(100);
    const fresh=login(3),wrong=login();
    assert(fresh.record.issued>cutoff);
    await startPair(old,unused,early,wrong,fresh);
    await denied(old,unused,early,wrong);
    const active=await views(fresh);
    assert(active[0]!==active[1]);
    for(const [i,port] of ports.entries()){
      const view=active[1-i];
      const session=await send(fresh,{command:'session'},view,port);
      assert(session.status===200&&session.value.adoption===null);
      for(const command of ['exportAudit','reviewContribution'])
        assert.equal((await send(fresh,{command},view,port)).status,403);
      assert.equal((await send(old,{command:'session'},view,port)).status,401);
      assert.equal((await send(fresh,{command:'session'},previous[i],port)).status,401);
    }
    console.log('Both workers accepted fresh authentication only. No inherited profile or privileged access.');
    const adopted=await send(fresh,{command:'adopt',profileId},active[1],ports[0]);
    assert(adopted.status===200&&adopted.value.leaseId&&adopted.value.leaseId!==leaseId);
    const held=await lease.get();
    assert.equal((await reinviteAccess(db,uid,2)).outcome,'stale');
    assert.equal((await withdrawAccess(db,uid,1)).outcome,'stale');
    assert((await grant.get()).updateTime.isEqual(current.updateTime));
    for(const [i,port] of ports.entries()){
      for(const command of ['renew','release'])
        assert.equal((await send(old,{command,leaseId},previous[i],port)).status,401);
      const state=await send(fresh,{command:'session'},active[1-i],port);
      assert(state.value.adoption.leaseId===adopted.value.leaseId);
    }
    assert((await lease.get()).updateTime.isEqual(held.updateTime));
    const released=await send(fresh,{command:'release',leaseId:adopted.value.leaseId},active[0],ports[1]);
    assert(released.value.released);
    assert.equal((await send(fresh,{command:'exit'},active[1],ports[0])).status,200);
    for(const port of ports)for(const view of active)
      assert.equal((await send(fresh,{command:'session'},view,port)).status,401);
    await denied(fresh,old,unused);
    assert(Date.now()<old.record.issued+lifetime);
    assert((await profile.get()).updateTime.isEqual(original)&&!(await ledger.get()).get('closed'));
    console.log('Retries preserved the new lease. Sign-out blocked both views on both workers before expiry.');
  }finally{
    await stopWorkers();
    await deleteApp(app);
    fs.rmSync(temp,{recursive:true,force:true});
  }
}
if(require.main===module)run().catch(e=>{
  console.error('Re-invitation check failed',e.code||e.name,e.stack.split('\n')
    .filter(l=>l.startsWith('    at ')&&l.includes('reinvitation-check.js')).slice(0,4));
  process.exitCode=1;
});
