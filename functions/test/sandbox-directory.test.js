'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {attributes} = require('../sandbox/profile-filter');
const {makeSandbox, PROJECT} = require('../sandbox/operations');

test('picker age changes on the birthday and unknown dates stay unknown', () => {
  const person = {birthDate:'1992-04-19'};
  assert.equal(attributes(person,'2028-04-18').age,35);
  assert.equal(attributes(person,'2028-04-19').age,36);
  assert.equal(attributes({},'2028-04-19').age,null);
  assert.equal(attributes(person,'1991-04-19').age,null);
});

test('local directory spans pages, applies filters and returns only public labels and availability', async () => {
  const actor = {uid:'guest',token:{aud:PROJECT,iss:'https://securetoken.google.com/'+PROJECT,
    name:'Test guest',firebase:{sign_in_provider:'google.com'}}};
  const docs = Array.from({length:25},(_,i)=>({id:String(1000+i),data:()=>({
    displayName:'Synthetic '+i,birthDate:'1992-04-19',post:[{job:'Beauty Therapist'}],
    gender:'Female',geography:[{type:'home',geo:[47,7]}]})}));
  const db = {collection:name=>({
    where(){return this;},select(){return this;},orderBy(){return this;},limit(){return this;},
    async get(){return {docs:name==='users'?docs:[{id:'1003'}]};}
  })};
  const clock = ()=>Date.parse('2028-04-19T12:00:00Z');
  const call = makeSandbox(db,clock,()=>()=>{});
  const params = {command:'profiles',directory:true,profession:'therapist',ageMin:36};
  const result = await call(actor,params);
  assert.equal(result.profiles.length,25);
  assert.equal(result.profiles.filter(x=>x.available).length,24);
  assert.deepEqual(result.profiles[3],{id:'1003',displayName:'Synthetic 3',age:36,
    profession:'Beauty Therapist',available:false});
  assert.equal((await call(actor,{...params,search:'1024'})).profiles.length,1);
  assert.equal((await call(actor,{...params,ageMin:37})).profiles.length,0);
  await assert.rejects(makeSandbox(db,clock)(actor,params),{code:'invalid-argument'});
});
