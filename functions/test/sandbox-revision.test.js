'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
process.env.NODE_PATH = [path.resolve(__dirname, '../node_modules'), process.env.NODE_PATH]
  .filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {slots, available, admit} = require('../../scripts/stage3/admission');
const {validLedger} = require('../../scripts/stage3/cohort-runtime');

test('six watches, one per account, and two reserved slots across revisions', () => {
  const watch = Array.from({length:6}, (_,i) => ({id:String(i), until:100, recovery:false, watch:String(i).repeat(64)}));
  assert.equal(available(watch.slice(0,1),false,watch[0].watch),false);
  assert.equal(available(watch,false,'7'.repeat(64)),false);
  const full = [...watch,...Array.from({length:8},(_,i)=>({id:'x'+i,until:100,recovery:false,watch:null}))];
  assert.equal(available(full,false,null),false);
  assert.equal(available(full,true,null),true);
  const both = [...full,{id:'a',until:100,recovery:true,watch:null},{id:'b',until:100,recovery:true,watch:null}];
  assert.equal(available(both,true,null),false);
  assert.deepEqual(slots({slots:both},100),[]);
  assert.throws(()=>slots({slots:[{until:10}]},0));
});

test('malformed watch state cannot silently reopen a revision', () => {
  const state={closed:false,used:[0,0,0]};
  const key='1'.repeat(64);
  const ticket={id:'demo',until:1};
  const valid=open=>validLedger({...state,watches:{[key]:{open,starts:[0]}}});
  assert(valid([ticket]));
  assert(!valid([ticket,ticket]));
  assert(!valid([{...ticket,until:NaN}]));
  assert(!validLedger({...state,watches:[]}));
});

test('denial and failed work charge the ledger and release only owned slots', async () => {
  const row={closed:false,used:[0,0,0]};
  const ref={get:async()=>({data:()=>structuredClone(row),updateTime:1}),update:async patch=>Object.assign(row,patch)};
  const book=(command,work)=>admit(()=>ref,()=>100,'synthetic-edge',command,work);
  await assert.rejects(book('watch',async()=>{
    assert.equal(row.slots.length,1);
    assert.equal((await book('watch',()=>assert.fail())).status,429);
    assert.equal(row.slots.length,1);
    throw Error('interrupted');
  }),/interrupted/);
  assert.deepEqual(row.slots,[]);
  assert.deepEqual(row.used,[3,3,0]);
  row.closed=true;
  assert.equal((await book('dashboard',()=>assert.fail())).status,429);
  assert.equal(await book('release',()=>true),true);
  assert.deepEqual(row.used,[6,6,0]);
});

const {canonical,decode}=require('../../scripts/stage3/review-backup');
const {purge,rebase}=require('../../scripts/stage3/review-recovery');
const {FieldValue, Timestamp, GeoPoint}=require('firebase-admin/firestore');

test('portable pages preserve vector, coordinate, bytes, nested nulls and nanoseconds',()=>{
  const row={time:new Timestamp(2027,123456789),point:new GeoPoint(47.5,7.6),
    content:[null,Buffer.from([0,127,255])],vector:FieldValue.vector([1.25,-3,0])};
  const saved=canonical(row);
  assert.deepEqual(JSON.parse(saved,decode),row);
  assert.throws(()=>canonical({$kind:'injected'}));
  assert.throws(()=>JSON.parse('{"$kind":"unknown"}',decode));
});

test('restore invalidates the withdrawn reaction and receipt only, including repeated removal',()=>{
  const targetPath='sandboxThreads/example/posts/a',actor='synthetic-hour4';
  const receipt={accountUid:actor,targetPath,profileId:'6331',type:'good',kind:'thread.reaction'};
  const before={'sandboxActivity/1':receipt,[targetPath]:{text:'kept',marks:[
    {id:'1',uid:'6331',type:'good'},{id:'2',uid:'111',type:'good'}]},
    'sandboxRounds/53':{result:{counted:2}},'sandboxCohortBudgets/d':{closed:true}};
  const clean=purge(before,actor);
  assert.equal(clean[targetPath].marks.length,1);
  assert.deepEqual(clean['sandboxRounds/53'],before['sandboxRounds/53']);
  assert.deepEqual(clean,purge(clean,actor));
  assert.throws(()=>purge({...before,'sandboxActivity/1':{...receipt,kind:'unexpected'}},actor));
});

test('rebase updates both the saved value and receipt only after matching the previous generation',()=>{
  const targetPath='sandboxProfileEdits/6277';
  const state={[targetPath]:{source:'old'},'sandboxActivity/1':{targetPath,source:'old'}};
  rebase(state,'new');
  assert.equal(state[targetPath].source,'new');
  assert.equal(state['sandboxActivity/1'].source,'new');
  state[targetPath].source='unrecognized';
  assert.throws(()=>rebase(state,'next'));
});
