'use strict';

const {GeoPoint}=require('firebase-admin/firestore');
const Engine=require('../../functions/mr1-engine');
const Offline=require('../../functions/sandbox/mr1-offline');
const Review=require('../../functions/context-review');
const {capacity:checkCapacity,flat}=require('../../functions/mr1-service');

const version=Offline.SPACE;
const capacity=(db,writes)=>checkCapacity(db,writes,Offline.MAX_COMMIT_BYTES);

async function score(db,input,point,stamp,bundle=Offline.model(input),tx){
  if(bundle?.embedding_space!==Offline.SPACE)throw Error('Expected sandbox offline scoring inputs.');
  const population=await Engine.population(db,bundle,point,stamp,tx);
  return {bundle,population,rows:population.members.map(m=>({
    uid:m.user_id,name:m.displayName,R:m.relevance_score,weight:m.isr_score,cohort:m.cohort
  }))};
}

function planPublication(db,{id,input,point,round,scoring,author}){
  const {bundle,population}=scoring;
  const publicRef=db.collection('microcommunities').doc(id);
  const issueRef=db.collection('issues').doc(id);
  const discRef=db.collection('discussions').doc(id);
  const common={title:input.title,description:input.description,submitter_id:author,
    created_at:round.createdAt,ends:round.ends,location:new GeoPoint(...point),
    relevance_scores:Object.fromEntries(scoring.rows.map(row=>[row.uid,row.R])),
    isr_scores:round.weights,scoring_version:bundle.version};
  const writes=[
    [issueRef,{...common,issue_id:id,status:'open',...flat(bundle.model),
      mr1_model:bundle,mr1_model_hash:Review.hash(bundle),offline_fixture:true}],
    [discRef,{...common,topic:input.title,creator_uid:author,status:'discussion',
      participants:round.members,independentSandbox:true}],
    [db.collection('issue_vectors').doc(id),Offline.issueVector(input)],
    [publicRef,{microcommunity_id:id,issue_id:id,member_count:round.members.length,scoring_version:bundle.version}],
    ...population.members.map(m=>[db.collection('microcommunity_members').doc(id+'_'+m.user_id),
      {...Offline.storedMember(m),microcommunity_id:id}])
  ];
  return writes;
}
module.exports={version,score,planPublication,capacity};
