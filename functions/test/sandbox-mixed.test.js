'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
process.env.NODE_PATH=[path.resolve(__dirname,'../node_modules'),process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {delta,reserved,headroom,hour,selectMembers}=require('../../scripts/stage3/mixed');
const {allowed}=require('../../scripts/stage3/cohort-runtime');

test('cohort selection intersects real membership and chat IDs after deduplication',()=>{
  const list=[1,'1',2,'3',4,5,6,7,8,9];
  assert.deepEqual(selectMembers(list,[9,8,7,'6',5,3,2,'1']),['1','2','3','5','6','7']);
  assert.throws(()=>selectMembers(list,[1,2,3,4,5,'5',10]),/six confirmed/);
});
test('mixed workload reports authorization and reservation overhead and protects recovery',()=>{
  assert.deepEqual(reserved('joinMr1'),[15506,5202,0]);
  assert.deepEqual(reserved('createMr1'),[5505,5202,0]);
  assert(allowed([24294,10598,1],reserved('joinMr1')));
  assert(!allowed([24295,10598,1],reserved('joinMr1')));
  assert(!allowed([24294,10599,1],reserved('joinMr1')));
  assert.deepEqual(headroom([39801,15800,15799]),[-1,0,1]);
});
test('one-hour projection counts each of 40 waits and five renewals once',()=>{
  const other=[5000,700,2],idle=[108,12,0],renew=[60,24,0];
  const measured=other.map((v,i)=>v+idle[i]+renew[i]);
  const projected=hour(measured,idle,renew);
  assert.deepEqual(delta(projected,other),[4620,600,0]);
  assert.deepEqual(measured,[5168,736,2]);
});
test('SDK probe isolates visitor and fixture document traffic and restores hooks',async()=>{
  const {observe}=require('../../scripts/stage3/session-cost');
  class Ref{
    constructor(firestore){this.firestore=firestore;}
    onSnapshot(listener){listener({});}
    async set(){}
  }
  const client=()=>({
    doc(){return new Ref(this);},
    async getAll(){return [{},{}];},
    async runTransaction(work){
      return work({get:async()=>({size:0}),getAll:async()=>[{},{}],create(){},delete(){}});
    }
  });
  const app=client(),fixture=client(),original=Ref.prototype.onSnapshot,probe=observe(app);
  try{
    await fixture.getAll();
    await fixture.doc().set({});
    fixture.doc().onSnapshot(()=>{});
    assert.deepEqual(probe.totals,[0,0,0]);
    await app.getAll();
    await app.doc().set({});
    app.doc().onSnapshot(()=>{});
    await app.runTransaction(async tx=>{
      await tx.get();
      await tx.getAll();
      tx.create();
      tx.delete();
    });
    assert.deepEqual(probe.totals,[6,2,1]);
  }finally{probe.close();}
  assert.equal(Ref.prototype.onSnapshot,original);
});
