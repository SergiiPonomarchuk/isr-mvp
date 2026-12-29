'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {storedMember,readMember}=require('../sandbox/mr1-offline');

function sample(){
  return {user_id:'11',displayName:'Fixture',cohort:'B',
    D_score:0,G_score:.5,S_score:1/3,X_score:.2,relevance_score:.45,direct_relevance:.42,
    social_addition:.03,social_source:'3',social_tie:.2,social_links:{'7':0,'23':.1},
    expertise_score:6.25,isr_score:.512,contribution_score:4,
    mr1_evidence:{local:{education:Math.PI,D:0,X:0,S:1/3,G:.5,experience:6.125}}};
}

test('local evidence v1 preserves precision, distinct effective X, ties and links',()=>{
  const row=sample();
  const stored=storedMember(row);
  assert.deepEqual(stored.mr1_evidence,{v:1,local:[0,.5,1/3,0,Math.PI,6.125,.2]});
  assert.deepEqual(readMember(stored),row);
  const zero={...row,cohort:'A',social_addition:0,social_tie:0,social_source:null};
  delete zero.isr_score;
  assert.deepEqual(readMember(storedMember(zero)),zero);
});

test('previous rows stay readable and fields used by the earlier Join stay in place',()=>{
  const {social_tie,...legacy}=sample();
  assert.deepEqual(readMember(legacy),legacy);
  const {mr1_evidence,...before}=legacy;
  const {mr1_evidence:compact,...after}=storedMember(sample());
  assert.deepEqual(after,before);
  const meta={microcommunity_id:'fixture',membership_source:'explicit_join'};
  assert.deepEqual(readMember({...after,...meta,mr1_evidence:compact}),{...sample(),...meta});
});

test('local storage refuses unknown evidence shapes and malformed versions',()=>{
  const invalid=e=>e.status===409;
  for(const change of [m=>delete m.mr1_evidence.local.S,m=>m.mr1_evidence.next={},
    m=>m.mr1_evidence.local.extra=0,m=>m.mr1_evidence.local.G=Infinity,m=>m.social_tie=-1]){
    const row=sample();
    change(row);
    assert.throws(()=>storedMember(row),invalid);
  }
  for(const change of [m=>m.mr1_evidence.v=2,m=>delete m.mr1_evidence.v,
    m=>m.mr1_evidence.local.pop(),m=>m.mr1_evidence.local.push(0),
    m=>m.mr1_evidence.local[1]=NaN,m=>m.mr1_evidence.local[6]=1.01,
    m=>m.mr1_evidence.extra={},m=>m.social_tie=0,m=>delete m.mr1_evidence]){
    const row=storedMember(sample());
    change(row);
    assert.throws(()=>readMember(row),invalid);
  }
});
