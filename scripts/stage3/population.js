'use strict';
// Disposable offline comparison only. No export of visitor or synthetic profile data.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {isDeepStrictEqual:equal}=require('node:util');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {profileIndex,filters}=require('../../functions/sandbox/profile-filter');
const {projection,combined,populationHash}=require('./reads');
const {hash}=require('../../functions/context-review');
const MR1=require('../stage2/mr1-matching');
const {newRound}=require('../../functions/sandbox/rounds');
const {joinIssue}=require('../../functions/join-issue');
const {flat}=require('../../functions/mr1-service');
const C=require('../../functions/sandbox/contribution');
const calculation=require('../../functions/contribution-offline');
const {PROJECT}=require('../../functions/sandbox/join-cutoff');
const pinned='e3ca466665870d78eea07c3a00d001eb6afe7b3f49b47580b052feb59d815ae2';
const count=9150;
// Fixed inputs only. Keep the direct and indirect populations separately pinned.
const expected=Object.freeze({
  Bilim:Object.freeze({direct:41,indirect:202,total:243}),
  Andim:Object.freeze({direct:1013,indirect:3981,total:4994})
});
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
const check=(ok,message)=>assert(ok,message);
const basis=rows=>rows.map(m=>({uid:m.user_id,R:m.relevance_score,E:m.expertise_score}));
const stamp='2026-12-28T12:00:00.000Z';
const cases=[['Bilim',[47.594,7.614]],['Andim',[47.5,7.5]]];
const inputFor=city=>({city,title:city+' community library',description:'Accessible entrances and safe school crossings',context:'Local teachers and residents'});
const read=(db,fn)=>db.runTransaction(fn,{readOnly:true});

async function directory(db){
  const index=await profileIndex(db,db.collection('users'),()=>Date.parse(stamp));
  assert.equal(index.size,count);
  return index;
}
function searches(index){
  const runs=[];
  for(const args of [{},{ageMin:25,ageMax:48,gender:'Female'},{profession:'teacher'},
    ...[.1,1,5].map(radiusKm=>({geo:{x:.5,y:.5,radiusKm}}))]){
    const match=filters(args,check);
    runs.push([...index].filter(([,row])=>row.displayName&&(!match||match(row))).map(([id,row])=>({
      id,displayName:row.displayName,age:row.age,profession:row.professions.join(', '),available:true
    })));
  }
  return runs;
}

// A completed synthetic task with an approved effect. Keep changing Values,
// reviews and action history outside the immutable population snapshot.
async function review(db,uid){
  const topicId='test-'+hash(uid),taskId=hash(topicId),id=hash([topicId,taskId]);
  const completedAt='2026-12-25T10:00:00.000Z';
  const task={status:'done',in_charge_uid:uid,completedAt,step:'Install ramp',results:'Verified',marks:[]};
  const round=db.collection('sandboxRounds').doc(topicId);
  const record={id,topicId,taskId,profileId:uid,completedAt,knownAt:completedAt,version:calculation.ITEM_VERSION,
    rubricHash:hash(C.rubric),sourceHash:hash([uid,completedAt,task.step,task.results,[]]),
    operands:{time_hours:2,experience_normal:1,experience_person:1,experience_min:1,result:1},
    effects:[{item:'1.1.1.a',score:40,reason:'Synthetic access benefit'}],
    marks:{member_ids:[uid],entries:[{uid,tag:'good'}]}};
  const ref=db.collection('sandboxContributionReviews').doc(id);
  const old=await ref.get();
  if(old.exists){assert(equal(old.data(),record));return;}
  await db.batch().create(round,{phase:'approved',result:{selected:0}})
    .create(round.collection('tasks').doc(taskId),task).create(ref,record).commit();
}

const Offline=require('../../functions/sandbox/mr1-offline');
const {joining}=require('../../functions/mr1-engine');
const limit=Offline.MAX_COMMIT_BYTES-32768;
const proto=require('google-gax').protobuf.Root.fromJSON(require('@google-cloud/firestore/build/protos/v1.json'));
const commit=proto.lookupType('google.firestore.v1.CommitRequest');

function measure(db,writes){
  const database='projects/'+db.projectId+'/databases/(default)';
  const encoded=writes.map(([ref,data])=>({update:{name:database+'/documents/'+ref.path,
    fields:db._serializer.encodeFields(data)},currentDocument:{exists:false}}));
  return commit.encode({database,writes:encoded}).finish().length;
}

// Compare every persisted field with its source, independently of the encoder.
async function verifyMembers(db,id,expected,scored){
  const docs=await db.collection('microcommunity_members').where('microcommunity_id','==',id).get();
  const round=(await db.doc('sandboxRounds/'+id).get()).data();
  const weights=Object.fromEntries(expected.map(m=>[m.user_id,scored.scores[m.user_id].weight]));
  assert.equal(docs.size,expected.length);
  assert(equal(round.weights,weights)&&equal(round.members,Object.keys(weights)),'Round differs');
  const snapshot=(await db.collection(C.snapshots).doc(id).get()).data();
  assert(equal(snapshot,{...scored.snapshot,topicId:id}),'Review or Values snapshot differs');
  for(const name of ['issues','discussions']){
    const doc=await db.collection(name).doc(id).get();
    assert(equal(doc.get('isr_scores'),weights));
    if(name==='discussions')assert(equal(doc.get('participants'),round.members));
    assert(equal(doc.get('relevance_scores'),Object.fromEntries(expected.map(m=>[m.user_id,m.relevance_score]))));
  }
  const byId=new Map(expected.map(m=>[m.user_id,m]));
  const rows=docs.docs.map(doc=>{
    const row=Offline.readMember(doc.data());
    const uid=row.user_id;
    assert(doc.id===id+'_'+uid&&byId.has(uid));
    const source=byId.get(uid);
    const fields=['user_id','displayName','cohort','D_score','G_score','S_score','X_score',
      'relevance_score','direct_relevance','social_addition','social_source','social_links',
      'social_tie','expertise_score','mr1_evidence'];
    if(source.membership_source)fields.push('membership_source');
    const wanted=Object.fromEntries(fields.map(k=>[k,source[k]]));
    assert(equal(row,{...wanted,microcommunity_id:id,contribution_score:scored.scores[uid].C,
      isr_score:weights[uid]}),'Stored evidence or score differs for '+uid);
    return row;
  });
  return {round,rows};
}

// Exercise the existing publication planner, then the actual Join transaction.
// Authentication was tested separately. Only the synthetic adoption is stubbed.
async function publish(db,input,point,scoring,contribution,joiningUid,now){
  const id='follow-'+hash(randomUUID());
  const members=scoring.population.members.map(m=>({...m,
    isr_score:contribution.scores[m.user_id].weight,contribution_score:contribution.scores[m.user_id].C}));
  const weights=Object.fromEntries(members.map(m=>[m.user_id,m.isr_score]));
  const author=members[0].user_id;
  const round=newRound(id,weights,input.title,[],now,{author,description:input.description,location:input.city});
  const writes=MR1.planPublication(db,{id,input,point,round,author,
    scoring:{...scoring,population:{...scoring.population,members}}});
  const ref=db.collection('sandboxRounds').doc(id);
  writes.push([ref,round],[db.collection(C.snapshots).doc(id),{...contribution.snapshot,topicId:id}]);
  const size=measure(db,writes);
  // Reconstruct the pre-change storage layout only for the negative control.
  const legacy=writes.map(([ref,data])=>{
    if(!data.mr1_evidence)return [ref,data];
    const {social_tie,...old}=Offline.readMember(data);
    return [ref,old];
  });
  const before=measure(db,legacy);
  if(input.city==='Andim'){
    assert(before>limit);
    assert.throws(()=>MR1.capacity(db,legacy),e=>e.status===413&&e.message.includes('atomic publication capacity'));
  }
  assert(size<limit);
  MR1.capacity(db,writes);
  const batch=db.batch();
  for(const [doc,value] of writes)batch.create(doc,value);
  await batch.commit();
  const original=await verifyMembers(db,id,members,contribution);
  const user=(await db.doc('users/'+joiningUid).get()).data();
  const issue=(await db.doc('issues/'+id).get()).data();
  const existing=original.rows.map(data=>({data}));
  const newcomer=joining(user,Offline.vectors(user),issue,scoring.bundle,existing);
  const expanded=[...original.rows,newcomer];
  const prior={...contribution.snapshot,topicId:id};
  const recomputed=await read(db,tx=>C.apply(db,tx,id,basis(expanded),flat(scoring.bundle.model),
    prior.cutoff,prior,joiningUid));
  const sandbox={actor:{uid:'offline-a',name:'Test actor'},clock:()=>now,
    authorize:async()=>({profileId:joiningUid,leaseId:'simulated',expiresAt:now+60000})};
  const join=()=>joinIssue(db,{issueId:id},new Date(now),sandbox);
  assert.equal((await join()).already_member,false);
  assert.equal((await join()).already_member,true);
  const after=await verifyMembers(db,id,expanded,recomputed);
  assert.equal(after.round.revision,1);
  const scores=after.rows.map(m=>[m.user_id,m.relevance_score,m.expertise_score,m.contribution_score,m.isr_score]);
  return {members:after.round.members,weights:after.round.weights,scores,capacity:{before,size,limit}};
}

async function run(db){
  const users=db.collection('users').where('sandboxEligible','==',true);
  const raw=await users.select(...combined).get();
  const rows=raw.docs.map(d=>d.data());
  assert.equal(rows.length,count);
  assert(raw.docs.every((d,i)=>String(rows[i].uid)===d.id));
  assert.equal(populationHash(rows),pinned);
  const titles=await db.collection('discussions').select('topic').get();
  const original=titles.docs.filter(d=>!d.id.startsWith('follow-'));
  assert.equal(original.length,194);
  const marker=db.collection('sandboxPopulationTests').doc(randomUUID());
  await marker.create({version:pinned});
  const cache=projection(db,count);
  const open=async(tx,day=stamp,draft)=>cache.open((await (tx?tx.get(marker):marker.get())).get('version'),day,draft);
  const cold=await open();
  const baseline=await directory(db);
  const [candidate,concurrent]=await Promise.all([directory(cold.db),directory(cold.db)]);
  assert.equal(candidate,concurrent);
  assert(equal(baseline,candidate),'Directory differs');
  const results=searches(candidate);
  assert(equal(results,searches(baseline)),'Filter results differ');
  console.log(JSON.stringify({profiles:baseline.size,combinedBytes:bytes(rows),filterCounts:results.map(s=>s.length),
    fullDirectoryBytes:bytes({profiles:results[0],next:null}),titles:original.length,relatedProfiles:rows.filter(r=>r.socialRelations?.length).length}));
  const now=Date.now();
  let scans=1;
  for(const [city,point] of cases){
    const input=inputFor(city);
    const direct=await MR1.score(db,input,point,stamp);
    const checked=await open();
    const projected=await MR1.score(checked.db,input,point,stamp);
    assert(equal(projected,direct),'Check differs');
    const members=direct.population.members;
    assert.equal(direct.population.population_count,count);
    assert.deepEqual({direct:direct.population.A,indirect:direct.population.B,total:members.length},expected[city]);
    const ids=new Set(members.map(m=>m.user_id));
    const outsider=raw.docs.find(d=>!ids.has(d.id)).id;
    const subject=members[0].user_id;
    await review(db,subject);
    const publicId='test-'+city;
    const weights=flat(direct.bundle.model);
    const apply=(tx,s)=>C.apply(db,tx,publicId,basis(s.population.members),weights,stamp);
    const preview=await read(db,tx=>apply(tx,direct));
    assert(preview.snapshot.reviews.some(r=>r.profileId===subject));
    const current=await read(db,async tx=>{
      const scored=await MR1.score(db,input,point,stamp,direct.bundle,tx);
      return {scored,contribution:await apply(tx,scored)};
    });
    const proposed=await read(db,async tx=>{
      const active=await open(tx,stamp,checked.key);
      const scored=await MR1.score(active.db,input,point,stamp,projected.bundle,{get:q=>q.get()});
      return {scored,contribution:await apply(tx,scored)};
    });
    assert(equal(current,proposed)&&equal(current.scored,direct)&&equal(preview,current.contribution),'Create differs');
    const a=await publish(db,input,point,current.scored,current.contribution,outsider,now);
    const b=await publish(db,input,point,proposed.scored,proposed.contribution,outsider,now);
    assert(equal(a,b),'Join differs');
    scans+=2;
    console.log(JSON.stringify({city,members:members.length,direct:direct.population.A,relative:direct.population.B,
      afterJoin:a.members.length,capacity:a.capacity,reviewedC:preview.scores[subject].C,
      baseline:scans*count,optimized:cache.meter.loaded+cache.meter.pointers}));
  }
  await assert.rejects(read(db,tx=>open(tx,'2026-12-29T12:00:00.000Z',cold.key)),/stale draft/);
  for(const field of ['skills','socialRelations']){
    const changed=rows.slice();
    changed[0]={...rows[0],[field]:[...(rows[0][field]||[]),{test:true}]};
    const version=populationHash(changed);
    assert.notEqual(version,pinned);
    await marker.update({version});
    await assert.rejects(read(db,tx=>open(tx,stamp,cold.key)),/stale draft/);
  }
  await assert.rejects(open(),/wrong population/);
  await marker.update({version:pinned});
  const before=cache.meter.loaded;
  const [a,b]=await Promise.all([open(),open()]);
  assert.equal(a.db,b.db);
  assert.equal(cache.meter.loaded-before,count);
  assert(equal(await directory(a.db),baseline));
  console.log('Passed stale day, skills, ties, digest mismatch and concurrent refresh.');
}

async function main(){
  assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18159');
  const app=initializeApp({projectId:PROJECT});
  try{await run(getFirestore(app));}finally{await deleteApp(app);}
}
if(require.main===module)main().catch(e=>{
  console.error(e.name,e.message.slice(0,140),e.stack.split('\n').filter(x=>x.includes(' at ')).slice(0,4).join('\n'));
  process.exitCode=1;
});

// A rejected Create may keep the checked draft. It must have no durable
// publication, member, receipt, registry entry or published flag.
async function verifyRefusal(db,draftId,input){
  const Similar=require('../../functions/similar-issues');
  const digest=Similar.hash(['independent',draftId]);
  const id='follow-'+digest;
  const draft=await db.collection('sandboxIssueDrafts').doc(draftId).get();
  assert(draft.exists&&!draft.get('published'));
  const paths=['issues','issue_vectors','discussions','microcommunities','sandboxRounds',
    'sandboxIndependentIssues',C.snapshots].map(name=>db.collection(name).doc(id));
  paths.push(db.collection('sandboxActivity').doc(digest),
    db.collection('sandboxIssueTitles').doc(Similar.hash(Similar.titleKey(input.title))));
  assert((await db.getAll(...paths)).every(doc=>!doc.exists));
  assert((await db.collection('microcommunity_members').where('microcommunity_id','==',id).limit(1).get()).empty);
}

module.exports={pinned,cases,inputFor,expected,verifyRefusal};
