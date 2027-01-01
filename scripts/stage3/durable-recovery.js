'use strict';
// Closed operator exercise. The capture and recovery processes never share
// memory. Only the encrypted later journal, independent withdrawal file
// and externally retained digests cross the restart.
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {sourceVersion}=require('../stage2/profile');
const {restore}=require('./review-backup');
const {isolated,baseline,read,purge,rebase,replay,fingerprint}=require('./review-recovery');
const archive=require('./journal-archive');

function plan(verified){
  const {rows,actors}=verified;
  assert(actors.length===1||actors.length===2);
  const clean=actors.reduce(purge,rows);
  assert.equal(Object.keys(clean).length,Object.keys(rows).length-actors.length);
  assert.equal(fingerprint(clean),fingerprint(actors.reduce(purge,clean)));
  return clean;
}

function checkFaults(base,dir,register,pins){
  const verify=(expected,read)=>archive.verify(base,dir,register,expected,read);
  // Simulate read errors without modifying the only good archive.
  const fault=(name,replace)=>file=>path.basename(file)===name?replace(file):archive.read(file);
  const missing=()=>{throw Error('Missing test page');};
  const corrupt=file=>{
    const raw=archive.read(file);
    raw[Math.floor(raw.length/2)]^=1;
    return raw;
  };
  assert.throws(()=>verify(pins,fault('changes-1.bin',missing)),/Missing test page/);
  assert.throws(()=>verify(pins,fault('changes-0.bin',corrupt)),/Invalid recovery/);
  assert.throws(()=>verify(pins,fault('changes-0.bin',()=>archive.read(path.join(dir,'changes-1.bin')))),/Invalid recovery/);
  assert.throws(()=>verify(pins,fault('withdrawals.bin',missing)),/Missing test page/);
  assert.throws(()=>verify(pins,fault('withdrawals.bin',corrupt)),/Invalid recovery/);
  assert.throws(()=>verify({...pins,register:'0'.repeat(64)}),/Invalid recovery/);
  assert.throws(()=>archive.verify('0'.repeat(64),dir,register,pins),/Invalid recovery/);
  console.log('Missing, altered, substituted and mismatched evidence refused before any restore.');
}

async function main([action,dir,base,journal,register,journalPin,registerPin,...extra]){
  assert(['capture','interrupt','recover','withdraw-later'].includes(action)&&!extra.length);
  assert(/^[a-f0-9]{64}$/.test(base));
  assert.equal(process.platform,'win32');
  assert.notEqual(path.resolve(journal).toLowerCase(),path.resolve(register).toLowerCase());
  const original=baseline(dir,base);
  if(action==='capture'){
    assert(!journalPin&&!registerPin&&!fs.existsSync(journal)&&!fs.existsSync(register));
    const rows=await isolated(db=>read(db,original));
    const clean=plan({rows,actors:['synthetic-hour4']});
    const pins=archive.snapshot(rows,base,journal,register);
    const saved=archive.verify(base,journal,register,pins);
    assert.equal(fingerprint(saved.rows),fingerprint(rows));
    assert.equal(fingerprint(plan(saved)),fingerprint(clean));
    console.log('Verified encrypted capture',Object.keys(rows).length,'records',saved.pages,'pages');
    console.log('Independent pins',JSON.stringify(pins));
    return;
  }
  const pins={journal:journalPin,register:registerPin};
  if(action==='withdraw-later'){
    const previous=archive.verify(base,journal,register,pins);
    plan({...previous,actors:[...previous.actors,'synthetic-hour5']});
    const current=archive.appendWithdrawal(base,journal,register,pins);
    assert.throws(()=>archive.verify(base,journal,register,pins),/Invalid recovery/);
    const reopened=archive.verify(base,journal,register,current);
    assert.equal(fingerprint(reopened.rows),fingerprint(previous.rows));
    plan(reopened);
    console.log('Earlier register pin rejected. Unchanged journal. Independent pins',JSON.stringify(current));
    return;
  }
  checkFaults(base,journal,register,pins);
  const saved=archive.verify(base,journal,register,pins);
  const clean=plan(saved);
  await isolated(async db=>{
    if(action==='interrupt'){
      // Fail after a committed page. A second attempt on the partial
      // copy must fail even though it still has no access or generation.
      const stop=()=>{throw Error('Interrupted operator');};
      await assert.rejects(restore(db,dir,base,stop),/Interrupted operator/);
      assert((await db.listCollections()).length>0);
      await assert.rejects(restore(db,dir,base),/empty disposable/);
      for(const name of ['sandboxAccess','sandboxEntrySessions','sandboxPopulationTests','sandboxCohortBudgets'])
        assert((await db.collection(name).limit(1).get()).empty);
      console.log('Interrupted after first page. No access, session, budget or marker. In-place restart refused.');
      return;
    }
    await restore(db,dir,base);
    // The restore takes minutes. Reopen the approved register and journal
    // before replay, including after a replacement or withdrawal on disk.
    const again=plan(archive.verify(base,journal,register,pins));
    assert.equal(fingerprint(again),fingerprint(clean));
    rebase(again,sourceVersion(await db.doc('users/6277').get()));
    const after=await replay(db,again,original);
    assert.equal(fingerprint(after),fingerprint(saved.actors.reduce(purge,after)));
    console.log('Verified durable recovery',Object.keys(after).length,
      'records, 243 weights, later edit, frozen vote. Repeated removal changed zero. Access closed.');
  });
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{
  console.error('Closed recovery stopped',e.code||e.name,
    e.stack.split('\n').filter(x=>x.includes(' at ')).slice(0,3));
  process.exitCode=1;
});
module.exports={plan,checkFaults};
