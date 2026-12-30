'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {plan,unchanged}=require('../../scripts/stage3/join-budget');
const large=[15500,5200,0];
const stamp={isEqual:other=>other===stamp};
function snapshot(size,overrides={}){
  return {exists:true,id:'topic',updateTime:stamp,data:()=>({
    sourceId:'topic',revision:1,members:Array.from({length:size},(_,i)=>String(i+1)),...overrides
  })};
}
test('Join sizes only an authoritative round and keeps the large fallback',()=>{
  assert.deepEqual(plan(snapshot(243),large).limit,[1229,443,0]);
  assert.deepEqual(plan(snapshot(4994),large).limit,[15482,5194,0]);
  for(const row of [null,snapshot(0),snapshot(2,{sourceId:'elsewhere'}),
    snapshot(3,{revision:null}),snapshot(5001),{data:()=>undefined}]){
    assert.deepEqual(plan(row,large).limit,large);
  }
});
test('Join refuses stale versions, same-size replacements and missing rounds',()=>{
  const first=plan(snapshot(243),large);
  assert(unchanged(first,snapshot(243)));
  assert(!unchanged(first,snapshot(244)));
  assert(!unchanged(first,snapshot(243,{revision:2})));
  assert(!unchanged(first,{...snapshot(243),updateTime:{isEqual:()=>false}}));
  assert(!unchanged(first,{exists:false,data:()=>undefined}));
});
