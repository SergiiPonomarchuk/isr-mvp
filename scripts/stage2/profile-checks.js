'use strict';
// After governance-checks.js on 18089 only. Synthetic accounts and public.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {makeSandbox,PROJECT}=require('../../functions/sandbox/operations');
const {readers}=require('./read');

assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18089');
const db=getFirestore(initializeApp({projectId:PROJECT}));
let now=Date.now();
const call=makeSandbox(db,()=>now,readers);
const denied=code=>({code});

async function client(profileId,moderator=false){
  const auth={uid:randomUUID(),token:{name:'Local test visitor',aud:PROJECT,iss:'https://securetoken.google.com/'+PROJECT,
    sandboxModerator:moderator,firebase:{sign_in_provider:'google.com'}}};
  const {leaseId}=await call(auth,{command:'adopt',profileId});
  return (command,data={})=>call(auth,{command,...(!['audit','remove'].includes(command)?{leaseId}:{}),...data});
}
async function test(){
  const a=await client('1016');
  const read=async()=> (await a('dashboard')).profile;
  const before=await read();
  assert(before.edit.ordered);
  assert.equal(Object.values(before.values_taxonomy.items).flat().length,145);
  const op={source:before.edit.source,revision:before.edit.revision,group:'values',
    values:{values_description:'Sandbox example'},operationId:randomUUID()};
  try{
    await assert.rejects(a('saveProfile',{...op,profileId:'8418'}),denied('invalid-argument'));
    await assert.rejects(a('saveProfile',{...op,source:'stale'}),denied('aborted'));
    await assert.rejects(a('saveProfile',{...op,values:{...op.values,values_taxonomy:{}}}),denied('invalid-argument'));
    await a('saveProfile',op);
    await a('saveProfile',op);
    const now=await read();
    assert.equal(now.edit.revision,before.edit.revision+1);
    assert(now.edit.changed);
    assert.deepEqual(before.values_taxonomy,now.values_taxonomy);
    await assert.rejects(a('saveProfile',{...op,operationId:randomUUID()}),denied('aborted'));
    await a('saveProfile',{...op,operationId:randomUUID(),revision:now.edit.revision,values:null});
    assert.equal((await read()).values_description,before.edit.original||undefined);
  }finally{await a('release');}
  await assert.rejects(a('saveProfile',op),denied('failed-precondition'));
  console.log('Lease, field, source, revision, idempotency and taxonomy checks passed.');
}
test().catch(e=>{console.error(e.code,e.stack.split('\n').filter(x=>x.includes('profile-checks.js')));process.exitCode=1;});
