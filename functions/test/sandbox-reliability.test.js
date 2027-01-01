'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {gzipSync}=require('node:zlib');
const path=require('node:path');
process.env.NODE_PATH=[path.resolve(__dirname,'../node_modules'),process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {projection,populationHash,unpack}=require('../../scripts/stage3/projection');
const {revise}=require('../../scripts/stage3/cohort-runtime');

test('verified packed roster refuses gaps, reordered documents, changed content and oversized inflation',async()=>{
  const rows=Array.from({length:9150},(_,i)=>({uid:i+1,gender:'x'}));
  const version=populationHash(rows);
  const chunk=(id,items)=>{
    const body=gzipSync(JSON.stringify(items)).toString('base64');
    return {id,data:()=>({body})};
  };
  const docs=Array.from({length:92},(_,i)=>chunk(String(i).padStart(3,'0'),rows.slice(i*100,i*100+100)));
  assert.throws(()=>unpack(docs.slice(1)),/Incomplete/);
  assert.throws(()=>unpack(docs.slice().reverse()),/Wrong roster/);
  assert.throws(()=>unpack([chunk('000','x'.repeat(1048577)),...docs.slice(1)]));
  let reads=0;
  const source={projectId:'demo-isr-sandbox',collection(name){
    assert.equal(name,'sandboxRoster');
    return {limit(n){
      assert.equal(n,93);
      return {async get(){reads+=docs.length;return {docs,size:docs.length};}};
    }};
  }};
  const cache=projection(source,9150,true);
  const original=docs[0];
  docs[0]=chunk('000',rows.slice(0,100).reverse());
  await assert.rejects(cache.open(version,'2026-12-31'),/wrong population/);
  docs[0]=original;
  const a=await cache.open(version,'2026-12-31');
  const b=await cache.open(version,'2026-12-31');
  assert.equal(a.db,b.db);
  assert.equal(reads,184);
  assert.deepEqual((await a.db.collection('users').select('uid','gender').get()).docs.map(d=>d.data()),rows);
});

test('a racing budget update preserves the competing charge and includes stale reads',async()=>{
  let calls=0;
  const ref={
    async get(){return {updateTime:++calls,data:()=>({closed:false,used:[calls*10,1,0]})};},
    async update(patch,precondition){
      assert.equal(precondition.lastUpdateTime,calls);
      if(calls===1)throw Object.assign(Error('stale'),{code:9});
      assert.deepEqual(patch.used,[23,2,0]);
    }
  };
  assert.equal(await revise(ref,row=>({reads:2,patch:{used:[row.used[0]+1,2,0]},result:'ok'})),'ok');
  assert.equal(calls,2);
});

test('an uncertain ledger change is never replayed and malformed ledgers stay closed',async()=>{
  let attempts=0;
  const ref={
    async get(){return {updateTime:1,data:()=>({closed:false,used:[12,3,0]})};},
    async update(){attempts++;throw Object.assign(Error('unknown'),{code:4});}
  };
  await assert.rejects(revise(ref,row=>({patch:row})),{code:4});
  assert.equal(attempts,1);
  ref.get=async()=>({data:()=>({used:[0,0,0]})});
  await assert.rejects(revise(ref,row=>({patch:row})),{code:'resource-exhausted'});
  assert.equal(attempts,1);
});

test('watch expiry charges the policy read only if account verification reaches Firestore',async()=>{
  const {EventEmitter}=require('node:events');
  const {coordination}=require('../../scripts/stage3/coordination');
  const {accountIdentity}=require('../../scripts/stage2/account');
  const project='demo-isr-sandbox';
  const until=Date.now()+60000;
  const session={uid:'demo-test',name:'Test',sessionId:'test',expiresAt:until,
    audience:project,issuer:'https://securetoken.google.com/'+project,provider:'google.com',
    verified:true,revoked:false,disabled:false};
  const ref={collection(){return this;},doc(){return this;},
    get:async()=>({get:()=>until}),
    onSnapshot(fn){
      queueMicrotask(()=>fn({get:()=>1}));
      return ()=>{};
    }};
  const data={topicId:'topic',leaseId:'lease',version:0};
  const visitor={ref,until};
  for(const state of ['expired','revoked','authorized']){
    let actual=0;
    const counters={reads:0};
    const identity=accountIdentity({
      verify:()=>state==='expired'?null:session,
      access:()=>{actual++;return {enabled:state==='authorized',epoch:1};},
      logout:()=>{}
    });
    const shared=coordination(ref,(_cmd,_limit,work)=>work({deadline:until}),counters,{},null,
      async()=>({adoption:{leaseId:data.leaseId}}));
    const watch=shared.wait(new EventEmitter(),{visitor},data,async onRead=>
      !!await identity.resolve({},null,'watch',Date.now(),onRead));
    if(state==='authorized')assert.equal(await watch,true);
    else await assert.rejects(watch,{code:'unauthenticated'});
    assert.equal(actual,state==='expired'?0:1);
    assert.equal(counters.reads,2+actual); // grant, changed topic and optional policy
  }
});

test('a sustained series of rejected versions pays every stale lookup without replaying a business command',async()=>{
  const {revise}=require('../../scripts/stage3/cohort-runtime');
  let attempts=0,paid;
  const ref={
    async get(){return {data:()=>({used:[10,10,0],closed:false}),updateTime:attempts+1};},
    async update(patch,options){
      assert.equal(options.lastUpdateTime,attempts+1);
      if(++attempts<=13)throw Object.assign(Error('Lost version'),{code:9});
      paid=patch.used;
    }
  };
  const result=await revise(ref,row=>({reads:2,patch:{used:[row.used[0]+2,11,0]},result:'settled'}));
  assert.equal(result,'settled');
  assert.deepEqual(paid,[38,11,0]);
  assert.equal(attempts,14);
});