'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
process.env.NODE_PATH = [path.resolve(__dirname, '../node_modules'), process.env.NODE_PATH]
  .filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {createHash}=require('node:crypto');
const {gzipSync}=require('node:zlib');
const {verify}=require('../../scripts/stage3/journal-archive');
const {canonical}=require('../../scripts/stage3/review-backup');
const {plan}=require('../../scripts/stage3/durable-recovery');
const {compare}=require('../../scripts/stage3/compare-reads');
const hash=b=>createHash('sha256').update(b).digest('hex');

// The integration run exercises Windows DPAPI. Test protocol invariants
// on every CI platform with an in-memory codec and no key or data files.
function fixture({run='fixture',withdrawals=['synthetic-hour4'],seq=0,count=1}={}){
  const base='1'.repeat(64),target='demo-isr-sandbox/(default)';
  const rows={'sandboxRounds/53':{winner:0}};
  const page=gzipSync(canonical({run:'fixture',seq,entries:Object.entries(rows)}));
  const manifest=Buffer.from(canonical({v:1,target,base,count,run:'fixture',
    pages:[hash(page)],content:hash(canonical(rows))}));
  const journal=hash(manifest);
  const register=gzipSync(canonical({v:1,target,run,base,journal,withdrawals}));
  const files={'changes-0.bin':page,'manifest.json':manifest,'withdrawals.bin':register};
  const pins={journal,register:hash(register)};
  return {files,pins,open:(expected=pins)=>verify(base,'pages','registry',expected,
    f=>files[path.basename(f)],blocks=>blocks,f=>Object.hasOwn(files,path.basename(f)))};
}

test('require independent pins, exact content and page ordering',()=>{
  const one=fixture();
  assert.equal(one.open().rows['sandboxRounds/53'].winner,0);
  assert.throws(()=>one.open({journal:'2'.repeat(64),register:'3'.repeat(64)}));
  assert.throws(()=>fixture({seq:1}).open());
  assert.throws(()=>fixture({count:2}).open());
  one.files['changes-0.bin'][0]^=1;
  assert.throws(()=>one.open());
});

test('a missing, unrelated or unapproved register never means restore everyone',()=>{
  const missing=fixture();
  delete missing.files['withdrawals.bin'];
  assert.throws(()=>missing.open());
  assert.throws(()=>fixture({run:'stale'}).open());
  assert.throws(()=>fixture({withdrawals:[]}).open());
  assert.throws(()=>fixture({withdrawals:['unknown']}).open());
  assert.throws(()=>plan(fixture().open()));
});

test('comparison rejects a changed reply even when it saves reads',async()=>{
  const state=[0,0,0];
  const counter=async()=>state.slice();
  await assert.rejects(compare({people:[{}],ports:[0,1],sample:counter,used:counter,
    call:async(v,command,input,expected,port)=>{
      state[0]+=port?1:2;
      return {changed:port===1};
    }}),/reply changed/);
});
test('later withdrawal must match its predecessor and an independently current pin',()=>{
  const {open,pins,files}=fixture();
  const publish=predecessor=>{
    files['later.bin']=gzipSync(canonical({v:1,target:'demo-isr-sandbox/(default)',
      run:'fixture',base:'1'.repeat(64),journal:pins.journal,predecessor,
      withdrawals:['synthetic-hour5']}));
    return {...pins,register:hash(Buffer.concat([files['withdrawals.bin'],files['later.bin']]))};
  };
  const wrong=publish('2'.repeat(64));
  assert.throws(()=>open(wrong));
  const current=publish(pins.register);
  assert.throws(()=>open(pins));
  assert.deepEqual(open(current).actors,['synthetic-hour4','synthetic-hour5']);
  delete files['later.bin'];
  assert.throws(()=>open(current));
});

test('a later post removal preserves the earlier reaction removal and the frozen result',()=>{
  const key='sandboxThreads/test/posts/message', frozen='sandboxRounds/53';
  const rows={
    [key]:{text:'Example',uid:'6930',marks:[{id:'r',uid:'6331',type:'good'}]},
    'sandboxActivity/r':{kind:'thread.reaction',accountUid:'synthetic-hour4',
      targetPath:key,profileId:'6331',type:'good'},
    'sandboxActivity/p':{kind:'thread.post',accountUid:'synthetic-hour5',
      targetPath:key,profileId:'6930',textHash:hash('Example')},
    [frozen]:{result:{counted:2,winner:0}}
  };
  const after=plan({rows,actors:['synthetic-hour4','synthetic-hour5']});
  assert.deepEqual(after[key],{text:'',uid:'6930',marks:[],removed:true});
  assert.deepEqual(after[frozen],rows[frozen]);
  assert.equal(Object.keys(after).length,2);
  assert.equal(rows[key].text,'Example');
});
