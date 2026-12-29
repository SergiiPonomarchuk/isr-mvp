'use strict';
const {jobRows}=require('../profile-data');


const {createHash}=require('node:crypto');
const AI=require('../ai-config');
const Multi=require('../multi-reference');
const {terms}=require('../similar-issues');
const {VERSION}=require('../cbc-policy');
const SPACE='sandbox-local-text-1';
const MAX_COMMIT_BYTES=4*1024*1024;
const fields=['uid','displayName','birthDate','skills','geography','socialRelations','features','post','sandboxEligible'];

function vector(text){
  const values=Array(AI.EMBED_DIMS).fill(0);
  for(const term of terms(text)){
    const digest=createHash('sha256').update(term).digest();
    values[digest.readUInt32BE(0)%values.length]+=digest[4]%2?1:-1;
  }
  return values;
}

function skillText(skill){
  return [skill.name,skill.specialization].filter(Boolean).join(' ');
}

function vectors(user){
  const work=jobRows(user.post).flatMap(item=>[item.job,item.department]);
  const skills=(user.skills||[]).map(skillText);
  const profile=[...work,...skills,...(user.features||[])].filter(Boolean).join(' ');
  return {embedding_model:SPACE,embedding_dims:AI.EMBED_DIMS,embedding_template:SPACE,
    profile_vector:vector(profile),experience_vectors:Object.fromEntries(
      (user.skills||[]).filter(skill=>['education','work experience'].includes(skill.type))
        .map(skill=>[String(skill.id),vector(skillText(skill))]))};
}

function model(input){
  const text=[input.title,input.description,input.context].filter(Boolean).join(' ');
  const aspect=vector(text);
  const reference={id:'local',aspect_id:'issue',evidence:input.description,
    relevance:{D:0,G:.7,S:.15,X:.15},aggregation:{R:.6,E:.25,C:.15},mu:40,sigma:45};
  return {version:VERSION,embedding_space:SPACE,scope:'building',
    model:Multi.reviewed([{id:'local',score:1}],[reference]),
    aspects:{issue:{vector:aspect,demographics:{}}}};
}

function sourceHash(title,description){
  return createHash('sha256').update(AI.issueText(title,description)).digest('hex');
}

function issueVector(input){
  return {vector:vector(AI.issueText(input.title,input.description)),model:SPACE,dims:AI.EMBED_DIMS,
    template_version:SPACE,text_sha256:sourceHash(input.title,input.description)};
}

function current(embedding,issue){
  return embedding?.model===SPACE && embedding.template_version===SPACE && embedding.dims===AI.EMBED_DIMS &&
    embedding.text_sha256===sourceHash(issue.title,issue.description) &&
    embedding.vector?.length===AI.EMBED_DIMS && embedding.vector.every(Number.isFinite);
}

// Only the single-reference offline model uses this layout. Keep every field
// read by older dashboards and Join (including social_links) at its old path.
// Version 1 stores native numbers, never rounded scores or stringified JSON.
const localFields=['D','G','S','X','education','experience'];
function invalidEvidence(){
  throw Object.assign(Error('Unsupported sandbox MR1 evidence.'),{status:409});
}

function compactEvidence(evidence,tie){
  const local=evidence?.local;
  if(!local || Object.keys(evidence).length!==1 || Object.keys(local).length!==localFields.length ||
    !localFields.every(key=>Object.hasOwn(local,key)&&Number.isFinite(local[key])) ||
    !Number.isFinite(tie)||tie<0||tie>1)invalidEvidence();
  return {v:1,local:[...localFields.map(key=>local[key]),tie]};
}

function readMember(row){
  const evidence=row.mr1_evidence;
  // Older sandbox rows have no version, and no separately persisted tie.
  if(evidence?.v===undefined&&!Array.isArray(evidence?.local)){
    compactEvidence(evidence,0);
    return row;
  }
  const values=evidence?.local;
  if(evidence?.v!==1||Object.keys(evidence).length!==2||!Array.isArray(values)||
    values.length!==localFields.length+1||Object.hasOwn(row,'social_tie'))invalidEvidence();
  const local=Object.fromEntries(localFields.map((key,i)=>[key,values[i]]));
  const tie=values[localFields.length];
  compactEvidence({local},tie);
  return {...row,mr1_evidence:{local},social_tie:tie};
}

function storedMember(member){
  const {user_id,displayName,cohort,D_score,G_score,S_score,X_score,relevance_score,
    direct_relevance,social_addition,social_source,social_links,expertise_score,
    isr_score,contribution_score,mr1_evidence}=member;
  return {user_id,displayName,cohort,D_score,G_score,S_score,X_score,relevance_score,
    direct_relevance,social_addition,social_source,social_links,expertise_score,
    ...(isr_score===undefined?{}:{isr_score}),contribution_score,
    mr1_evidence:compactEvidence(mr1_evidence,member.social_tie)};
}

module.exports={SPACE,MAX_COMMIT_BYTES,fields,vectors,model,issueVector,current,storedMember,readMember};
