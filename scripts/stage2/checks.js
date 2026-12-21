'use strict';
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {getFirestore}=require('firebase-admin/firestore');
const {initializeApp}=require('firebase-admin/app');
const {makeSandbox,PROJECT,LEASE_MS}=require('../../functions/sandbox/operations');
const {newRound}=require('../../functions/sandbox/rounds');
const {readers,profile}=require('./read');

assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18089');
assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
const db=getFirestore(initializeApp({projectId:PROJECT}));
let now=Date.now();
const call=makeSandbox(db,()=>now,readers);
const visitor=()=>({uid:randomUUID(),token:{name:'Test visitor',aud:PROJECT,
  iss:'https://securetoken.google.com/'+PROJECT,firebase:{sign_in_provider:'google.com'}}});
const a=visitor(), b=visitor();
async function run(){
  assert.equal(profile({}).known,null);
  assert.equal(profile({values_description:'Text only'}).known,null);
  assert.equal(profile({values_taxonomy:{items:{d1:[0,null,45]}}}).known,2);
  const anon=String(10000000+Math.floor(Math.random()*1000000));
  const extra=db.collection('users').doc(anon);
  await extra.create({uid:Number(anon),sandboxEligible:true,displayName:'Empty sample',values_description:'Text only'});
  const lease=await call(a,{command:'adopt',profileId:anon});
  const empty=await call(a,{command:'dashboard',leaseId:lease.leaseId});
  assert.equal(empty.entries.length,0);
  assert.equal(empty.profile.known,null);
  await assert.rejects(call(b,{command:'adopt',profileId:anon}),{code:'already-exists'});
  await assert.rejects(call(b,{command:'dashboard',leaseId:lease.leaseId}),{code:'failed-precondition'});
  now+=LEASE_MS+1;
  await assert.rejects(call(a,{command:'dashboard',leaseId:lease.leaseId}),{code:'failed-precondition'});
  await extra.delete();
  const large=await call(a,{command:'adopt',profileId:'8418'});
  const l=await call(a,{command:'dashboard',leaseId:large.leaseId});
  assert.equal(l.entries.filter(e=>e.origin==='imported').length,104);
  assert.equal(l.entries.filter(e=>e.origin==='sandbox').length,40);
  assert.equal(l.profile.known,null);
  await call(a,{command:'release',leaseId:large.leaseId});
  const {leaseId}=await call(a,{command:'adopt',profileId:'1016'});
  const home=()=>call(a,{command:'dashboard',leaseId});
  const detail=(topicId,kind,after)=>call(a,{command:'detail',leaseId,topicId,kind,...(after?{after}:{})});
  try{
    const x=await home();
    assert.equal(x.grouped.length,10);
    assert.equal(x.flat.length,10);
    assert(x.grouped.concat(x.flat).every(act=>act.action_id && act.action_name));
    assert(x.entries.some(e=>e.origin==='imported' && e.phase==='voting' && !e.eligible));
    assert(x.entries.some(e=>e.origin==='sandbox' && e.phase==='voting' && e.eligible));
    assert(!/"(ballots|supportOwners|accountUid|email|salary|profile_vector|leaseId|password|geo)"/.test(JSON.stringify(x)));
    await assert.rejects(detail('outside-public','public'),{code:'permission-denied'});
    await assert.rejects(call(a,{command:'dashboard',profileId:'1',leaseId}),{code:'invalid-argument'});
    const chat=x.entries.find(e=>e.phase==='chat');
    assert(chat);
    const followId='follow-'+randomUUID();
    const ref=db.collection('sandboxRounds').doc(followId);
    const round=newRound(chat.id,{'1016':1},'New follow-up',[],now,{author:'1016',description:'Discussion only'});
    await ref.create(round);
    const posts=db.batch();
    for(let i=0;i<26;i++){
      posts.create(db.collection('sandboxThreads').doc(followId).collection('posts').doc('m'+i),{
        uid:'1016',timestamp:new Date(now+i).toISOString(),text:'Sample '+i,marks:[],parentID:i?'m0':null});
    }
    await posts.commit();
    const y=await home();
    assert(y.entries.some(e=>e.id===followId && e.sourceId===chat.id && e.phase==='chat'));
    assert.equal((await detail(followId,'seed')).rows.length,0);
    const page=await detail(followId,'posts');
    assert.equal(page.rows.length,25);
    const later=await detail(followId,'posts',page.next);
    assert.equal(later.rows.length,1);
    assert.equal(later.rows[0].parentID,'post-m0');
    assert.equal(later.next,null);
    await ref.delete();
    console.log('Passed membership, history, actions, Values, pagination, follow-up, expiry and isolation checks.');
  } finally {await call(a,{command:'release',leaseId});}
  await assert.rejects(home(),{code:'failed-precondition'});
}
run().catch(e=>{console.error(e.code,e.stack?.slice(0,330));process.exitCode=1;});
