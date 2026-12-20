'use strict';
// Dedicated, empty Firestore emulator only. The reviewed context and vectors
// are fixtures. The population, storage and explicit Join use repository code.
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const AI=require('../ai-config');
const Engine=require('../mr1-engine');
const Review=require('../context-review');
const Multi=require('../multi-reference');
const {joinIssue}=require('../join-issue');
const {getFirestore,GeoPoint}=require('firebase-admin/firestore');
const {initializeApp}=require('firebase-admin/app');
const projectId='demo-isr-mr1-cities';
assert.equal(process.env.GCLOUD_PROJECT,projectId);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18092');
const db=getFirestore(initializeApp({projectId}));
const basis=i=>Array.from({length:AI.EMBED_DIMS},(_,j)=>+(i===j));
const stamp='2026-12-20T12:00:00.000Z';
const testCases=[
  {city:'Bilim',title:'Repair the footbridge deck',description:'Wear on the neighborhood footbridge deck affects nearby walkers.',
    point:[47.594,7.614],G:.15,S:.6,vector:basis(0)},
  {city:'Andim',title:'Restore the library side entrance',description:'Repair the side entrance serving the surrounding library neighborhood.',
    point:[47.559,7.588],G:.35,S:.4,vector:basis(1)}
];
function expected(raw){
  const input=Object.values(raw);
  const mean=key=>input.reduce((sum,row)=>sum+row[key],0)/input.length;
  return Object.fromEntries(Object.entries(raw).map(([uid,row])=>
    [uid,Math.round(1000*(.6*row.R/mean('R')+.25*row.E/mean('E')+.15))/1000]));
}
async function seed(example,base){
  const id=i=>String(base+i);
  const ids=[1,2,3,4,5,6,7,8].map(id);
  const ref=(name,k)=>db.collection(name).doc(k);
  const batch=db.batch();
  for(const [index,uid] of ids.entries()){
    const near=index<2;
    const links=index===0?[{type:'parent',relative:id(3),tie:.3},{type:'cousin',relative:id(4)}]:
      index===2?[{type:'parent',relative:id(6)}]:[];
    const skilled=index===4;
    batch.create(ref('users',uid),{uid:Number(uid),displayName:'Synthetic profile '+uid,
      birthDate:'1970-01-01',skills:skilled?[{id:'work',type:'work experience',time:4}]:[],
      geography:near?[{type:'home',geo:example.point}]:[],socialRelations:links});
    batch.create(ref('user_vectors',uid),{profile_vector:index===0?example.vector:basis(2),
      embedding_model:AI.EMBED_MODEL,embedding_dims:AI.EMBED_DIMS,embedding_template:AI.EMBED_TEMPLATE_VERSION,
      experience_vectors:skilled?{work:example.vector}:{}});
  }
  await batch.commit();
  return {id,ids,ref};
}

async function rehearse(example,base){
  const {id,ids,ref}=await seed(example,base);
  const reference={id:'case',aspect_id:'work',evidence:example.description,
    relevance:{D:0,G:example.G,S:example.S,X:.25},aggregation:{R:.6,E:.25,C:.15},mu:40,sigma:30};
  const bundle={version:Review.VERSION,scope:'building',model:Multi.reviewed([{id:'case',score:.8}],[reference]),
    aspects:{work:{vector:example.vector,demographics:{}}}};
  const {members,A,B}=await Engine.population(db,bundle,example.point,stamp);
  assert.equal(A,2);
  assert.equal(B,2);
  assert.deepEqual(members.map(m=>[m.user_id,m.cohort,m.relevance_score,m.expertise_score]),
    [[id(1),'A',.75,1],[id(2),'A',example.G,1],[id(3),'B',.075,1],[id(4),'B',0,1]]);
  assert.equal(members[2].social_source,id(1));
  assert.equal(members[3].social_addition,0);
  const raw=Object.fromEntries([[id(1),{R:.75,E:1}],[id(2),{R:example.G,E:1}],
    [id(3),{R:.075,E:1}],[id(4),{R:0,E:1}]]);
  const before=expected(raw);
  assert.deepEqual(Object.fromEntries(members.map(m=>[m.user_id,m.isr_score])),before);
  const key=example.city.toLowerCase();
  const issueRef=ref('issues',key),discRef=ref('discussions',key),publicRef=ref('microcommunities',key);
  const vectorRef=ref('issue_vectors',key);
  const issue={title:example.title,description:example.description,status:'open',created_at:stamp,
    ends:'2099-12-31',location:new GeoPoint(...example.point),scoring_version:bundle.version,
    mr1_model:bundle,mr1_model_hash:Review.hash(bundle),isr_scores:before,
    w_relevance:.6,w_expertise:.25,w_contribution:.15};
  const writes=db.batch();
  writes.create(issueRef,issue);
  writes.create(discRef,{topic:example.title,participants:Object.keys(before),isr_scores:before});
  writes.create(publicRef,{issue_id:key,member_count:members.length});
  const embedding={vector:example.vector,model:AI.EMBED_MODEL,dims:AI.EMBED_DIMS,
    template_version:AI.EMBED_TEMPLATE_VERSION,task_type:AI.TASK_TYPE_ISSUE,
    text_sha256:crypto.createHash('sha256').update(example.title+'. '+example.description).digest('hex')};
  for(const m of members)writes.create(ref('microcommunity_members',key+'_'+m.user_id),{...m,microcommunity_id:key});
  await writes.commit();
  const join=(uid)=>joinIssue(db,{issueId:key,submitterId:uid},stamp);
  await assert.rejects(join(id(5)),/vector is unavailable/);
  await vectorRef.create(embedding);
  const person=ref('user_vectors',id(5));
  await person.update({embedding_template:'incompatible-fixture'});
  await assert.rejects(join(id(5)),/needs complete current embeddings/);
  await person.update({embedding_template:AI.EMBED_TEMPLATE_VERSION});
  assert.deepEqual((await issueRef.get()).get('isr_scores'),before);
  // Legacy MR1 Join checks the phase and deadline. Sandbox support state
  // lives on a different record and must be checked by its own adapter.
  const supportRef=ref('sandboxRounds',key);
  await supportRef.create({phase:'chat',joinClosed:true,support:{[id(1)]:'start_voting'}});
  const supportBefore=(await supportRef.get()).data();
  assert.equal((await join(id(5))).members_count,5);
  const after=expected({...raw,[id(5)]:{R:0,E:5}});
  const joinedMember=(await ref('microcommunity_members',key+'_'+id(5)).get()).data();
  assert.equal(joinedMember.direct_relevance,0);
  assert.equal(joinedMember.membership_source,'explicit_join');
  assert.equal(joinedMember.expertise_score,5);
  assert.deepEqual((await issueRef.get()).get('isr_scores'),after);
  assert.deepEqual((await discRef.get()).get('isr_scores'),after);
  assert.equal((await publicRef.get()).get('member_count'),5);
  assert.deepEqual((await supportRef.get()).data(),supportBefore);
  assert.equal((await join(id(5))).already_member,true);
  assert.equal((await db.collection('membership_events').where('issue_id','==',key).get()).size,1);
  assert.deepEqual((await issueRef.get()).get('isr_scores'),after);
  await issueRef.update({status:'in_process'});
  await assert.rejects(join(id(7)),/during discussion/);
  assert.deepEqual((await issueRef.get()).get('isr_scores'),after);
  console.log(JSON.stringify({city:example.city,selected:members.map(m=>[m.user_id,m.cohort,m.relevance_score]),
    excluded:ids.slice(4),before,after,totalBefore:Object.values(before).reduce((a,b)=>a+b,0),
    totalAfter:Object.values(after).reduce((a,b)=>a+b,0),joiner:id(5)}));
  // Isolate the next population. Only fixtures owned by this demo are removed.
  for(const uid of ids){await ref('users',uid).delete();await ref('user_vectors',uid).delete();}
}
(async()=>{
  assert.equal((await db.listCollections()).length,0,'Start a fresh disposable emulator');
  await rehearse(testCases[0],100);
  await rehearse(testCases[1],200);
})().catch(error=>{console.error(error.stack);process.exitCode=1;}).finally(()=>db.terminate());
