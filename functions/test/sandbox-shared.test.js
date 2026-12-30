'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const path=require('node:path');
process.env.NODE_PATH=[path.resolve(__dirname,'../node_modules'),process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {coordination}=require('../../scripts/stage3/coordination');

function fixture(){
  const docs=new Map();
  function collection(name){
    return {doc:id=>({
      path:name+'/'+id,
      collection:sub=>collection(name+'/'+id+'/'+sub),
      set:async value=>docs.set(name+'/'+id,value)
    })};
  }
  const counters={reads:0,writes:0,deletes:0};
  const tx={
    async get(ref){
      const row=docs.get(ref.path);
      return {exists:!!row,get:k=>row?.[k]};
    },
    create(ref,value){assert(!docs.has(ref.path));docs.set(ref.path,value);},
    set(ref,value,options){
      assert.deepEqual(Object.keys(value),['version']);
      assert.equal(options.merge,true);
      docs.set(ref.path,{version:1+(docs.get(ref.path)?.version??0)});
    }
  };
  const db={collection,runTransaction:fn=>fn(tx),getAll:(...refs)=>Promise.all(refs.map(tx.get))};
  const shared=coordination(db,(_command,_limit,fn)=>fn(),counters,{});
  const subject={sessionKey:'fixture-1',key:'fixture-1-v1',epoch:1,until:Date.now()+60000};
  return {shared,tx,counters,subject,docs};
}
test('shared views bind session, policy and expiry and cannot reopen after logout',async()=>{
  const {shared,subject,tx}=fixture();
  const {view}=await shared.identify(subject);
  const visitor=await shared.resolve(subject,view);
  assert(visitor);
  assert.equal(await shared.resolve({...subject,key:'rotated',epoch:2},view),null);
  assert.equal(await shared.resolve({...subject,sessionKey:'alternate'},view),null);
  assert.equal(await shared.resolve({...subject,until:0},view),null);
  await shared.exit(visitor);
  assert.equal(await shared.resolve(subject,view),null);
  assert.equal(await shared.identify(subject),null);
  await assert.rejects(shared.current(tx,visitor),{code:'unauthenticated'});
  assert(await shared.identify({...subject,sessionKey:'other'}));
});
test('topic versions advance per mutation, not per request, and never contain message text',async()=>{
  const {shared,tx,counters,subject,docs}=fixture();
  const {view}=await shared.identify(subject);
  const auth={visitor:await shared.resolve(subject,view)};
  const call=(command,write=false,topicId='a')=>shared.transaction(tx,auth,
    {command,topicId,kind:'latest',text:'synthetic message'},async()=>{
      if(write)counters.writes++;
      return {};
    });
  assert.equal((await call('detail')).version,0);
  await call('post',true);
  await call('post');
  assert.equal((await call('detail')).version,1);
  await call('post',true);
  await call('react',true);
  assert.equal((await call('detail')).version,3);
  assert.equal((await call('detail',false,'b')).version,0);
  assert.deepEqual([...docs].filter(([k])=>k.startsWith('sandboxTopicVersions/')).map(([,v])=>v),[{version:3}]);
});
test('shared confirmation cannot transfer to another view, revision, topic or lease',async()=>{
  const {shared,tx,subject}=fixture();
  const create=async()=>({visitor:await shared.resolve(subject,(await shared.identify(subject)).view)});
  const auth=await create();
  const data={command:'support',topicId:'a',leaseId:'lease',revision:1,operationId:'one',confirm:true};
  const submit=(who,change={})=>shared.transaction(tx,who,{...data,...change},async()=>({ok:true}));
  await shared.grant(auth,data,Date.now()+60000);
  assert((await submit(auth)).ok);
  for(const change of [{topicId:'b'},{leaseId:'other'},{revision:2},{operationId:'two'}])
    await assert.rejects(submit(auth,change),{code:'already-exists'});
  await assert.rejects(submit(await create()),{code:'already-exists'});
  await shared.grant(auth,data,Date.now()-1);
  await assert.rejects(submit(auth),{code:'already-exists'});
});

test('topic grants cover renewal within a view but support still expires independently',async()=>{
  const {shared,subject,docs}=fixture();
  const {view}=await shared.identify(subject);
  const visitor=await shared.resolve(subject,view);
  const data={topicId:'topic',leaseId:'lease',operationId:'proposal',revision:0};
  const earlier=visitor.until-30000;
  await shared.grant({visitor},{...data,command:'detail'},earlier);
  await shared.grant({visitor},{...data,command:'support'},earlier);
  const deadline=kind=>[...docs].find(([path])=>path.includes('/'+kind+'/'))[1].until;
  assert.equal(deadline('topics'),visitor.until);
  assert.equal(deadline('pending'),earlier);
});
