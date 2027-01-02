'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
process.env.NODE_PATH = [path.resolve(__dirname, '../node_modules'), process.env.NODE_PATH]
  .filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {FieldPath} = require('firebase-admin/firestore');
const {sparseRows} = require('../../scripts/stage2/read');

test('sparse topic lookup bounds the query to the transaction membership and retains missing keys',async()=>{
  const ids=Array.from({length:63},(_,i)=>String(i+10));
  const pages=[];
  const source=new Map([['45',{title:'second page'}],['10',{title:'first'}],['39',{}],['71',{}],
    ['9000',{title:'outside the public'}]]);
  const collection={
    where(key,op,chunk){
      assert(key.isEqual(FieldPath.documentId()));
      assert.equal(op,'in');
      assert(chunk.length>0&&chunk.length<=30);
      return {select(...fields){
        assert.deepEqual(fields,['title','status']);
        return {chunk};
      }};
    }
  };
  const tx={async get({chunk}){
    pages.push(chunk);
    return {docs:chunk.filter(id=>source.has(id)).reverse().map(id=>({id,data:()=>source.get(id)}))};
  }};
  const home=()=>sparseRows(tx,collection,ids,'title status');
  assert.equal((await sparseRows(tx,collection,[],'title status')).size,0);
  const first=await home();
  assert.deepEqual(pages.flat(),ids);
  assert.deepEqual(pages.map(p=>p.length),[30,30,3]);
  assert.equal(first.size,4);
  assert.equal(first.get('45').title,'second page');
  assert.equal(first.get('10').title,'first');
  assert(first.has('39') && !first.has('9000') && !first.has('30'));
  source.delete('39');
  source.set('30',{status:'closed'});
  const next=await home();
  assert(!next.has('39') && next.get('30').status==='closed');
  await assert.rejects(sparseRows({get:async()=>{throw Error('No snapshot');}},collection,ids,'title status'),/No snapshot/);
});

test('only the paired review defers session reads and every watch still verifies its grant and proof',async()=>{
  const {EventEmitter}=require('node:events');
  const {coordination}=require('../../scripts/stage3/coordination');
  const until=Date.now()+60000;
  for(const pairedEntry of [false,true])for(const finalDisclosure of [false,true]){
    let checks=0,grants=0,stops=0,validUntil=until;
    const db={
      collection(){return this;},doc(){return this;},
      async get(){grants++;return {get:()=>validUntil};},
      onSnapshot(accept){
        queueMicrotask(()=>accept({get:()=>2}));
        return ()=>{stops++;};
      }
    };
    const runtime=coordination(db,(_cmd,_limit,work)=>work({deadline:until}),
      {reads:0},{pairedEntry},null,async()=>{checks++;return {adoption:{leaseId:'bound'}};});
    const auth={visitor:{until,ref:db},finalDisclosure};
    const command={topicId:'53',leaseId:'bound',version:1};
    const attempt=verify=>runtime.wait(new EventEmitter(),auth,command,verify);
    assert.equal(await attempt(()=>true),true);
    assert.equal(checks,pairedEntry&&finalDisclosure?0:1);
    await assert.rejects(attempt(()=>false),{code:'unauthenticated'});
    validUntil=0;
    await assert.rejects(attempt(()=>true),{code:'permission-denied'});
    assert.equal(grants,3);
    assert.equal(stops,2);
  }
});
