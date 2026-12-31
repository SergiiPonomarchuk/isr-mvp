'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const path=require('node:path');
process.env.NODE_PATH=[path.resolve(__dirname,'../node_modules'),process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {withdrawAccess,reinviteAccess}=require('../../scripts/stage3/withdraw-access');
const {commands}=require('../../scripts/stage2/service');

const uid='demo-visitor';
const policy='sandboxAccess/'+uid;
const binding='sandboxAdoptions/'+uid;
const lease='sandboxProfileLeases/3976';
const host='127.0.0.1:18169';
const projectId='demo-isr-sandbox';
process.env.GCLOUD_PROJECT=projectId;
process.env.FIRESTORE_EMULATOR_HOST=host;

// Stage writes in a private copy. The retry hook discards the first
// attempt and supplies a changed snapshot before retrying the function.
function fixture(retry){
  const pair={profileId:'3976',leaseId:randomUUID(),expiresAt:1800000};
  const rows={
    [policy]:{enabled:true,invited:true,epoch:1,reviewer:true},
    [binding]:pair,[lease]:{uid,...pair},
    'sandboxActivity/record':{kind:'thread.post',accountUid:uid},
    'sandboxProfileLeases/4186':{uid:'demo-other',profileId:'4186',leaseId:randomUUID()}
  };
  const writes=[];
  const db={projectId,databaseId:'(default)',
    collection(name){
      return {
        doc:id=>{assert(!id.includes('/'));return name+'/'+id;},
        where(field,op,value){
          assert.deepEqual([name,field,op,value],['sandboxProfileLeases','uid','==',uid]);
          return {limit:n=>{assert.equal(n,1);return {owned:true};}};
        }
      };
    },
    async runTransaction(fn){
      const staged=structuredClone(rows),attempt=[];
      const result=await fn({
        async get(ref){
          assert.equal(attempt.length,0);
          if(ref.owned)return {empty:!Object.entries(staged).some(([key,v])=>
            key.startsWith('sandboxProfileLeases/')&&v.uid===uid)};
          return {exists:Object.hasOwn(staged,ref),data:()=>staged[ref]};
        },
        update(ref,patch){Object.assign(staged[ref],patch);attempt.push(ref);},
        delete(ref){delete staged[ref];attempt.push(ref);}
      });
      if(retry){
        retry(rows);
        retry=null;
        return this.runTransaction(fn);
      }
      for(const ref of attempt){
        if(staged[ref])rows[ref]=staged[ref];
        else delete rows[ref];
      }
      writes.push(...attempt);
      return result;
    }
  };
  return {rows,writes,db,withdraw:(epoch=1)=>withdrawAccess(db,uid,epoch)};
}

test('explicit withdrawal removes exactly the matching pair and advances the grant only once',async()=>{
  const {rows,writes,withdraw}=fixture();
  assert.deepEqual(await withdraw(),{changed:true,outcome:'released'});
  assert(!rows[binding]&&!rows[lease]);
  assert.deepEqual(rows[policy],{enabled:false,invited:false,epoch:2,reviewer:true,
    withdrawal:{epoch:2,outcome:'released'}});
  assert.deepEqual(await withdraw(),{changed:false,outcome:'released'});
  assert.equal((await withdraw(2)).changed,false);
  assert.deepEqual(writes.sort(),[binding,lease,policy].sort());
});

test('unbound and missing grants have distinct outcomes, orphan leases require review',async()=>{
  const free=fixture();
  delete free.rows[binding];
  delete free.rows[lease];
  assert.deepEqual(await free.withdraw(),{changed:true,outcome:'unbound'});
  assert.deepEqual(free.writes,[policy]);
  const missing=fixture();
  delete missing.rows[policy];
  assert.deepEqual(await missing.withdraw(),{changed:false,outcome:'missing'});
  assert.deepEqual(missing.writes,[]);
  const orphan=fixture();
  delete orphan.rows[binding];
  assert.equal((await orphan.withdraw()).outcome,'review');
  assert.deepEqual(orphan.writes,[policy]);
});

test('conflicting or invalid records disable access and persist review without deleting evidence',async()=>{
  for(const change of [
    r=>delete r[lease],r=>r[lease].uid='demo-other',r=>r[binding].uid='demo-other',
    r=>r[lease].profileId='4186',r=>r[lease].leaseId=randomUUID(),r=>r[lease].expiresAt++,
    r=>r[binding].profileId='x/y/z',r=>r[binding].profileId=3976,
    r=>r[lease].leaseId=r[binding].leaseId='broken',
    r=>r[lease].expiresAt=r[binding].expiresAt=null
  ]){
    const {rows,writes,withdraw}=fixture();
    change(rows);
    const before=structuredClone(rows);
    assert.deepEqual(await withdraw(),{changed:true,outcome:'review'});
    assert.deepEqual(await withdraw(),{changed:false,outcome:'review'});
    assert.deepEqual(writes,[policy]);
    assert(!rows[policy].enabled&&!rows[policy].invited&&rows[policy].epoch===2);
    assert.equal(rows[policy].withdrawal.outcome,'review');
    assert.deepEqual(rows[binding],before[binding]);
    assert.deepEqual(rows[lease],before[lease]);
  }
});

test('transaction retry observes a completed renewal or a new holder instead of deleting stale references',async()=>{
  const renewal=fixture(r=>{r[binding].expiresAt++;r[lease].expiresAt++;});
  assert.equal((await renewal.withdraw()).outcome,'released');
  assert(!renewal.rows[lease]&&!renewal.rows[binding]);
  const newer={uid:'demo-new',profileId:'3976',leaseId:randomUUID(),expiresAt:3600000};
  const transfer=fixture(r=>{r[lease]=newer;});
  assert.equal((await transfer.withdraw()).outcome,'review');
  assert.deepEqual(transfer.rows[lease],newer);
  assert.deepEqual(transfer.writes,[policy]);
});

test('delayed withdrawal cannot affect a new invitation or a subsequent adoption',async()=>{
  const {rows,writes,withdraw}=fixture(r=>{
    r[policy].epoch=3;
    r[binding].leaseId=r[lease].leaseId=randomUUID();
  });
  assert.deepEqual(await withdraw(),{changed:false,outcome:'stale'});
  assert(rows[policy].enabled&&rows[binding]&&rows[lease]);
  assert.deepEqual(writes,[]);
});

test('withdrawal stays outside participant commands and refuses other targets and malformed requests',async()=>{
  assert(!Object.values(commands).flat().includes('withdrawAccess'));
  const {db,writes}=fixture();
  for(const epoch of [-1,'1',undefined,Number.MAX_SAFE_INTEGER])
    await assert.rejects(withdrawAccess(db,uid,epoch));
  for(const name of ['demo-','demo-a/b','visitor'])await assert.rejects(withdrawAccess(db,name,1));
  for(const patch of [{projectId:'other'},{databaseId:'other'}])
    await assert.rejects(withdrawAccess({...db,...patch},uid,1));
  process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8089';
  try{await assert.rejects(withdrawAccess(db,uid,1));}
  finally{process.env.FIRESTORE_EMULATOR_HOST=host;}
  assert.deepEqual(writes,[]);
});

test('re-invitation is operator-only, advances once and clears both roles',async()=>{
  assert(!Object.values(commands).flat().includes('reinviteAccess'));
  for(const outcome of ['released','unbound']){
    const {db,withdraw,rows,writes}=fixture();
    rows[policy].owner=true;
    if(outcome==='unbound'){delete rows[binding];delete rows[lease];}
    assert.equal((await withdraw()).outcome,outcome);
    writes.length=0;
    assert.deepEqual(await reinviteAccess(db,uid,2),{changed:true,outcome:'reinvited',epoch:3});
    const grant=rows[policy];
    assert(grant.enabled&&grant.invited&&grant.reinvitedAt&&grant.epoch===3);
    assert.equal(grant.owner,false);
    assert.equal(grant.reviewer,false);
    assert.deepEqual(grant.withdrawal,{epoch:2,outcome});
    assert.equal((await reinviteAccess(db,uid,2)).outcome,'stale');
    assert.equal((await withdraw(1)).outcome,'stale');
    assert.deepEqual(writes,[policy]);
  }
});

test('re-invitation refuses unresolved withdrawals, leftover holdings and invalid targets',async()=>{
  for(const change of [
    r=>delete r[policy].withdrawal,r=>r[policy].withdrawal.epoch=1,
    r=>r[policy].withdrawal.outcome='review',r=>r[policy].enabled=true,
    r=>r[policy].invited=true,r=>r[binding]={},r=>r[lease]={uid}
  ]){
    const {db,withdraw,rows,writes}=fixture();
    await withdraw();
    change(rows);
    writes.length=0;
    assert.deepEqual(await reinviteAccess(db,uid,2),{changed:false,outcome:'review'});
    assert.deepEqual(writes,[]);
  }
  const {db,rows,writes}=fixture();
  delete rows[policy];
  assert.equal((await reinviteAccess(db,uid,2)).outcome,'missing');
  await assert.rejects(reinviteAccess({...db,projectId:'other'},uid,2));
  await assert.rejects(reinviteAccess(db,uid,'2'));
  await assert.rejects(reinviteAccess(db,'visitor',2));
  assert.deepEqual(writes,[]);
});

test('only a trusted sign-in after the invitation boundary for this exact epoch is accepted',async()=>{
  const {accountIdentity}=require('../../scripts/stage2/account');
  const {logins}=require('../../scripts/stage3/candidate');
  const {createHash,randomBytes}=require('node:crypto');
  const cookie='bilim='+randomBytes(32).toString('hex');
  const digest=createHash('sha256').update(cookie).digest('hex');
  const issued=Date.now()-10;
  const record={uid,digest,issued};
  const req={headers:{cookie}};
  const legacy=logins([record])(req);
  assert.equal(legacy.invitationEpoch,1);
  for(const invitationEpoch of [0,-1,'3',null])assert.throws(()=>logins([{...record,invitationEpoch}]));
  const fresh=logins([{...record,invitationEpoch:3}])(req);
  const policy={enabled:true,invited:true,epoch:3,withdrawal:{epoch:2,outcome:'released'},
    reinvitedAt:{toMillis:()=>issued-1}};
  const resolve=(proof,grant=policy)=>accountIdentity({verify:async()=>proof,access:async()=>grant,
    logout:async()=>{},inviteOnly:true}).resolve(req,{},'identify',issued);
  const visitor=await resolve(fresh);
  assert(visitor&&visitor.epoch===3&&!visitor.owner&&!visitor.reviewer);
  for(const patch of [{invitationEpoch:undefined},{invitationEpoch:1},{invitationEpoch:4},
    {authenticatedAt:undefined},{authenticatedAt:issued-2},{authenticatedAt:issued-1},{authenticatedAt:issued+1}])
    assert.equal(await resolve({...fresh,...patch}),null);
  for(const patch of [{reinvitedAt:undefined},{withdrawal:undefined},
    {withdrawal:{epoch:2,outcome:'review'}},{withdrawal:{epoch:3,outcome:'released'}}])
    assert.equal(await resolve(fresh,{...policy,...patch}),null);
  assert.equal(await resolve(legacy),null);
});
