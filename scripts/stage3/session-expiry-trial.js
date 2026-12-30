'use strict';
const assert=require('node:assert/strict');
const {setTimeout:delay}=require('node:timers/promises');
const {hash}=require('../../functions/context-review');

async function exercise({db,a,b,views,watch,gate,measure,login}){
  const account=hash(login.uid);
  const slots=async()=> (await gate.get()).get('watches')[account];
  assert.equal((await slots()).open.length,0);
  const tabs=views.slice(0,3).map((view,i)=>[a,b][i%2].send({...watch,version:1},view));
  async function fourth(){
    for(let i=0;(await slots()).open.length!==3;i++){assert(i<400);await delay(25);}
    await b.send({...watch,version:1},views[3],429);
    await db.doc('sandboxTopicVersions/'+hash(watch.topicId)).set({version:2});
  }
  const replies=await Promise.all([...tabs,fourth()]);
  for(const result of replies.slice(0,3))assert.deepEqual(result,{changed:true});
  assert.equal((await slots()).open.length,0);
  for(let i=0;i<12&&(await slots()).starts.length<12;i++)await a.send(watch,views[0]);
  await measure('Throttled reconnect',()=>b.send(watch,views[1],429));
  const root=db.collection('sandboxWorkerSessions');
  const old=root.doc(hash('expired'));
  const view=old.collection('views').doc(hash('expired-view'));
  const topic=view.collection('topics').doc(hash('expired-topic'));
  const pending=view.collection('pending').doc(hash('expired-prompt'));
  const unrelated=db.doc('isolated/example/topics/'+hash('unrelated'));
  const past={until:Date.now()-1};
  await db.batch().create(old,{...past,active:true}).create(view,past).create(topic,past)
    .create(pending,past).create(unrelated,past).commit();
  const live=root.doc(hash(JSON.stringify([login.uid,login.sessionId])));
  const prompts=live.collection('views').doc(hash('fixture')).collection('pending');
  const batch=db.batch();
  for(let i=0;i<14;i++)batch.create(prompts.doc(hash(i)),past);
  await batch.commit();
  await gate.update({closed:true});
  await assert.rejects(a.rt.cleanup(),{code:'resource-exhausted'});
  assert((await old.get()).exists);
  await gate.update({closed:false});
  const one=await measure('Cleanup page',()=>a.rt.cleanup());
  assert.equal(one,15);
  assert.equal(await measure('Cleanup tail',()=>b.rt.cleanup()),3);
  assert.equal(await measure('Cleanup repeat',()=>a.rt.cleanup()),0);
  for(const row of await db.getAll(old,view,topic,pending))assert(!row.exists);
  assert((await unrelated.get()).exists);
  assert.equal((await b.send({command:'session'},views[0])).adoption.leaseId,watch.leaseId);
  await a.send({command:'exit'},views[0]);
  // Simulate elapsed lifetime on the logged-out account's child records.
  const stale=db.batch();
  for(const row of (await live.collection('views').get()).docs){
    stale.update(row.ref,past);
    for(const grant of (await row.ref.collection('topics').get()).docs)stale.update(grant.ref,past);
  }
  await stale.commit();
  assert.equal(await measure('Logged-out cleanup',()=>b.rt.cleanup()),8);
  assert.deepEqual((await live.get()).data(),{active:false});
  await a.send({command:'session'},views[0],401);
  assert.equal((await b.send({command:'identify'})).view,null);
  console.log('Multi-tab cap, rate limit, cleanup, live session and logout marker passed.');
}
module.exports={exercise};
