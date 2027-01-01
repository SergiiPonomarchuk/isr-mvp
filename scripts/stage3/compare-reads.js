'use strict';
// Isolate SDK deltas by sending one request at a time, before opening
// discussions. Alternate the first revision and verify identical replies.
const assert = require('node:assert/strict');
const {isDeepStrictEqual:same} = require('node:util');
const sum=(a,b)=>a.map((n,i)=>n+b[i]);
const delta=(a,b)=>a.map((n,i)=>n-b[i]);

async function compare({people,ports,topicId,call,used,sample,log}){
  const totals={};
  for(const [index,v] of people.entries()){
    const order=index%2?[1,0]:[0,1];
    async function check(label,command,input={},expected=200,visitor=v){
      const record=totals[label]??=[[0,0,0],[0,0,0]];
      const replies=[];
      for(const i of order){
        const before=await sample();
        assert.deepEqual(await used(),before);
        const result=await call(visitor,command,input,expected,ports[i]);
        const after=await sample();
        assert.deepEqual(await used(),after);
        record[i]=sum(record[i],delta(after,before));
        replies.push(result);
      }
      assert(same(...replies),label+' reply changed');
      return replies[0];
    }
    await check('stale','session',{},401,{...v,view:'stale'});
    await check('identify','identify');
    const session=await check('session','session');
    assert(session.adoption.leaseId===v.lease);
    const profiles=await check('directory','profiles',{directory:true});
    assert.equal(profiles.profiles.length,9150);
    const result=await check('dashboard','dashboard');
    assert(result.entries.some(e=>e.id===topicId));
    const {version}=await check('latest','detail',{topicId,kind:'latest'});
    assert(Number.isSafeInteger(version));
    // A version mismatch returns immediately through the catch-up branch.
    const changed=await check('catchup','watch',{topicId,version:version+1});
    assert.equal(changed.changed,true);
  }
  for(const [name,[a,b]] of Object.entries(totals)){
    assert.deepEqual(a.slice(1),b.slice(1));
    assert(b[0]<=a[0],name+' read regression');
  }
  assert(totals.dashboard[1][0]<totals.dashboard[0][0]);
  log('Matched commands',JSON.stringify(totals));
}
module.exports={compare};
