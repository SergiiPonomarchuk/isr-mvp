'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
process.env.NODE_PATH=[path.resolve(__dirname,'../node_modules'),process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {projection,populationHash}=require('../../scripts/stage3/reads');

test('offline projection checks scope, version, day, IDs and count before reuse',async()=>{
  const row={uid:1,skills:[{name:'Skill'}],sandboxEligible:true};
  const stamp='2026-12-28T12:00:00.000Z';
  const version=populationHash([row]);
  let id='1';
  const source={projectId:'demo-isr-sandbox',collection(){return this;},where(){return this;},
    select(){return this;},get(){return {size:1,docs:[{id,data:()=>row}]};}};
  assert.throws(()=>projection({...source,projectId:'other'},1),/Sandbox only/);
  await assert.rejects(projection(source,2).open(version,stamp));
  const cache=projection(source,1);
  id='2';
  await assert.rejects(cache.open(version,stamp),/wrong document ID/);
  id='1';
  const [first,second]=await Promise.all([cache.open(version,stamp),cache.open(version,stamp)]);
  assert.equal(first.db,second.db);
  const read=async()=> (await first.db.collection('users').select('skills').get()).docs[0].data();
  (await read()).skills[0].name='Changed copy';
  assert.equal((await read()).skills[0].name,'Skill');
  await assert.rejects(cache.open(version,'2026-12-29',first.key),/stale draft/);
  row.skills[0].name='New generation';
  await assert.rejects(cache.open(populationHash([row]),stamp,first.key),/stale draft/);
  await assert.rejects(cache.open('invalid',stamp),/wrong population/);
  assert.notEqual((await cache.open(populationHash([row]),stamp)).db,first.db);
});
