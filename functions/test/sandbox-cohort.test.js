'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
process.env.NODE_PATH=[path.resolve(__dirname,'../node_modules'),process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {day,allowed,ceiling,guard,cost}=require('../../scripts/stage3/cohort-runtime');
const {summarize,newRound}=require('../sandbox/rounds');
const {accountServer}=require('../../scripts/stage2/account');

test('Pacific day boundary follows standard and daylight time',()=>{
  for(const [date,hour] of [['2026-12-28','08'],['2026-07-12','07']]){
    const reset=Date.parse(date+'T'+hour+':00:00Z');
    assert.notEqual(day(reset-1),day(reset));
    assert.equal(day(reset),day(reset+1000));
  }
});
test('cohort budget holds 20 percent back and leaves a recovery margin',()=>{
  assert.deepEqual(ceiling,[40000,16000,16000]);
  assert(allowed([0,0,0],[15000,15000,0]));
  assert(allowed([0,0,0],[10029,10029,0]));
  assert(!allowed([0,0,0],[15803,15803,0]));
  assert(!allowed([0,0,0],[24953,24953,0]));
  assert(!allowed([34007,9632,6],cost.joinMr1));
  assert(allowed([0,0,0],[0,0,15800]));
  for(const i of [0,1,2]){
    const used=[0,0,0],charge=[0,0,0];
    used[i]=ceiling[i]-200;
    charge[i]=1;
    assert(!allowed(used,charge));
    assert(allowed(used,charge,true));
    used[i]=ceiling[i];
    assert(!allowed(used,charge,true));
    used[i]=-1;
    assert(!allowed(used,charge,true));
  }
});
test('corrected roster fits one reservation but the gate refuses insufficient headroom',()=>{
  const {expected}=require('../../scripts/stage3/population');
  for(const {direct,indirect,total} of Object.values(expected))assert.equal(direct+indirect,total);
  const size=expected.Andim.total;
  assert(cost.createMr1[1]>=size+8);
  assert(cost.joinMr1[1]>=size+1);
  assert(cost.joinMr1[0]>=3*size);
  assert(allowed([0,0,0],cost.joinMr1));
  assert(!allowed([0,16000-200-size,0],cost.createMr1));
  // At this measured point a small Join was refused because it must
  // reserve the entire worst case, including the two ledger operations.
  const reservation=cost.joinMr1.map((n,i)=>n+(i<2?2:0));
  assert(!allowed([24401,839,24],reservation));
  assert(allowed([24298,839,24],reservation));
  assert(!allowed([24299,839,24],reservation));
});
test('cohort and account adapters refuse mismatched projects and preview origins',()=>{
  assert.throws(()=>guard({projectId:'wrong'}));
  assert.throws(()=>accountServer({projectId:'demo-isr-sandbox'},new Map(),'https://example.invalid',{}),/disposable/);
});
test('29 percent stays open, 30 and 31 percent qualify',()=>{
  for(const weight of [29,30,31]){
    const r=newRound('trial',{'1':weight,'2':100-weight},'Decision',['A','B'],Date.now());
    r.ballots['1']=0;
    r.support['1']='finish_voting';
    assert.equal(summarize(r).management.action,weight<30?null:'finish_voting');
    r.phase='chat';
    r.support['1']='start_voting';
    assert.equal(summarize(r).management.action,weight<30?null:'start_voting');
  }
});
