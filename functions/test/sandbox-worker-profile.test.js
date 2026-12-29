'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
process.env.NODE_PATH=[path.resolve(__dirname,'../node_modules'),process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {profile}=require('../../scripts/stage2/read');
const {snapshot,sourceVersion}=require('../../scripts/stage2/profile');
const {accountIdentity}=require('../../scripts/stage2/account');
const {validLedger}=require('../../scripts/stage3/cohort-runtime');

test('sandbox displays each HOME independently from property, workplace and coordinate fields',()=>{
  const home={type:'home',address:'osbb 2, h12',unit:28,unit_type:'apartments',geo:[47.59,7.62]};
  const property={type:'property',address:'Garden 7',place:'Garden',use:'garden',geo:[47.6,7.6]};
  const work={type:'work',place:'Hospital',address:'Guild Street 1'};
  assert.deepEqual(profile({geography:[property,home,work]}).geography,[
    {type:'property',place:'Garden 7, garden'},{type:'home',place:'osbb 2, h12, flat 28'},
    {type:'work',place:'Hospital, Guild Street 1'}]);
  const labels=profile({geography:[
    {type:'home',address:'Andim',unit_type:'Andim',unit:1},
    {type:'home',unit_type:'city houses',address:'Quill Lane 1',unit:1},
    {type:'home',unit_type:'townhouses',address:'townhouse 2',unit:33}
  ]}).geography;
  assert.deepEqual(labels.map(x=>x.place),['Andim','Andim, Quill Lane 1','townhouse 2, house 33']);
  assert.deepEqual(profile({geography:[property,{type:'home'}]}).geography[1],{type:'home',place:''});
});
test('an existing address edit takes precedence over the imported HOME label',()=>{
  const user={data:()=>({geography:[{type:'home',address:'Andim'}]}),
    updateTime:{toDate:()=>new Date(0),nanoseconds:0}};
  const saved={source:sourceVersion(user),sections:{anchors:{geography:[{type:'home',place:'Saved'}]}}};
  assert.equal(snapshot(user,{data:()=>saved},profile).geography[0].place,'Saved');
  assert.equal(snapshot(user,{data:()=>null},profile).geography[0].place,'Andim');
});
test('ledger must be explicitly initialized with all three counters',()=>{
  assert(validLedger({closed:false,used:[0,0,0]}));
  for(const used of [null,[0,0],[0,0,0,0],[-1,0,0],[0,0,0.1],[0,'1',0]])
    assert(!validLedger({closed:false,used}));
  assert(!validLedger(undefined));
  assert(!validLedger({used:[0,0,0]}));
});
test('a role epoch change invalidates a prior account view even on regrant',async()=>{
  const project='demo-isr-sandbox';
  const assertion={verified:true,uid:'reviewer',name:'Test',sessionId:'offline',expiresAt:200,
    revoked:false,disabled:false,audience:project,issuer:'https://securetoken.google.com/'+project,provider:'google.com'};
  const policy={enabled:true,invited:true,reviewer:true,epoch:1};
  const identity=accountIdentity({verify:()=>assertion,access:()=>policy,inviteOnly:true,logout(){}});
  const resolve=()=>identity.resolve({},null,'identify',100);
  const original=await resolve();
  policy.epoch=3;
  assert.notEqual((await resolve()).key,original.key);
  policy.epoch='3';
  assert.equal(await resolve(),null);
});
