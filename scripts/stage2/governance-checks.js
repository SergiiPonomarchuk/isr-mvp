'use strict';
// Disposable, loopback-only transaction rehearsal. Adds a new synthetic
// public with known weights. Never update a baseline discussion or issue.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {makeSandbox,PROJECT}=require('../../functions/sandbox/operations');
const {readers}=require('./read');
const {newRound,summarize}=require('../../functions/sandbox/rounds');
assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18089');
const db=getFirestore(initializeApp({projectId:PROJECT}));
const weights={'1016':3,'8418':3,'1':4};
const source='stage4-public';
let now=Date.now();
const call=makeSandbox(db,()=>now,readers);
const denied=code=>({code});
async function client(profileId){
  const auth={uid:randomUUID(),token:{name:'Test visitor',aud:PROJECT,iss:'https://securetoken.google.com/'+PROJECT,
    firebase:{sign_in_provider:'google.com'}}};
  const {leaseId}=await call(auth,{command:'adopt',profileId});
  return (command,data={})=>call(auth,{command,leaseId,...data});
}
async function fixture(){
  const ref=db.collection('discussions').doc(source);
  if(!(await ref.get()).exists){
    const batch=db.batch();
    batch.create(ref,{topic:'Bilim square lighting',creator_uid:'1016',created_at:new Date(now).toISOString(),
      ends:'2026-12-09',isr_scores:weights,participants:Object.keys(weights),message_count:0});
    batch.create(db.collection('microcommunities').doc(source),
      {issue_id:source,microcommunity_id:source,member_count:3});
    for(const id in weights){
      const doc=await db.collection('users').doc(id).get();
      batch.create(db.collection('microcommunity_members').doc(source+'_'+id),
        {user_id:Number(id),displayName:doc.get('displayName'),microcommunity_id:source,
          relevance_score:.8,expertise_score:.5,isr_score:weights[id]});
    }
    await batch.commit();
  }
  return ref.get();
}
function boundaries(){
  for(const percent of [0,29,30,31]){
    const s=newRound(source,{1:percent||1,2:100-(percent||1)},'Test',['A','B'],now);
    if(percent)s.ballots['1']=0;
    assert.equal(summarize(s).outcome.result,percent>=30?'todo':'cancel');
    assert.equal(summarize(s).management.action,null);
    if(percent)s.support['1']='finish_voting';
    assert.equal(summarize(s).management.action,percent>=30?'finish_voting':null);
    s.phase='chat';
    if(percent)s.support['1']='start_voting';
    assert.equal(summarize(s).management.action,percent>=30?'start_voting':null);
    s.options=[];
    assert.equal(summarize(s).management.action,null);
  }
}
async function run(){
  boundaries();
  const before=await fixture();
  const a=await client('1016'), b=await client('8418');
  let replacement;
  try{
    const create={topicId:source,title:'Follow-up '+randomUUID().slice(0,6),description:'Test a proposal',
      location:'Bilim',options:[],operationId:randomUUID()};
    const {topicId}=await a('createFollowUp',create);
    assert.equal((await a('createFollowUp',create)).topicId,topicId);
    const round=()=>a('round',{topicId});
    const ref=db.collection('sandboxRounds').doc(topicId);
    assert.deepEqual((await ref.get()).get('weights'),weights);
    const action=(revision,more={})=>({topicId,revision,operationId:randomUUID(),...more});
    await assert.rejects(a('support',action(0,{confirm:false})),denied('failed-precondition'));
    const proposal={title:'Light the path',cost:'100',funding_source:'City',resources:['Lamp'],
      steps:[{step:'Check wiring',in_charge_uid:'8418'}]};
    for(const bad of [{cost:''},{resources:Array(21).fill('x')},{steps:[]},{steps:[{step:'X',in_charge_uid:'999999'}]},
      {author_uid:'1'},{steps:[{step:'X',in_charge_uid:'1',in_charge_name:'Spoof'}]}]){
      await assert.rejects(a('propose',action(0,{proposal:{...proposal,...bad}})),e=>['invalid-argument','permission-denied'].includes(e.code));
    }
    const submit=action(0,{proposal});
    await Promise.all([a('propose',submit),a('propose',submit)]);
    await assert.rejects(a('propose',{...submit,proposal:{...proposal,cost:'0'}}),denied('already-exists'));
    await assert.rejects(a('propose',action(1,{proposal})),denied('invalid-argument'));
    const begin=action(1,{confirm:false});
    assert.equal((await a('support',begin)).confirm,'start_voting');
    assert.equal((await round()).support,0);
    await b('propose',action(1,{proposal:{...proposal,title:'Move the lamp'}}));
    await assert.rejects(a('support',{...begin,confirm:true}),denied('aborted'));
    const decision=action(2,{confirm:false});
    assert.equal((await a('support',decision)).share,0.3);
    await a('support',{...decision,confirm:true});
    assert.equal((await round()).turnout,0);
    const ballot=action(3,{choice:0});
    await a('ballot',ballot);
    await a('ballot',ballot);
    assert.equal((await round()).turnout,0.3);
    assert.equal((await round()).support,0);
    await b('ballot',action(4,{choice:1}));
    assert.match((await round()).blocked,/tie/);
    await assert.rejects(a('support',action(5,{confirm:false})),denied('failed-precondition'));
    await b('release');
    replacement=await client('8418');
    await assert.rejects(replacement('ballot',action(5,{choice:0})),denied('permission-denied'));
    await assert.rejects(b('ballot',action(5,{choice:0})),denied('failed-precondition'));
    await a('ballot',action(5,{choice:1}));
    const finish=action(6,{confirm:false});
    assert.equal((await a('support',finish)).confirm,'finish_voting');
    assert.equal((await round()).phase,'voting');
    await a('support',{...finish,confirm:true});
    const frozen=(await round()).result;
    assert.equal(frozen.winner,1);
    await assert.rejects(a('ballot',action(7,{choice:0})),denied('permission-denied'));
    assert.deepEqual((await round()).result,frozen);
    const history=(await a('dashboard')).entries.find(e=>e.id===topicId);
    assert.equal(history.options[0].description[0].in_charge_uid,'8418');
    assert(!/ballots|Owners|accountUid|leaseId/.test(JSON.stringify(history)));
    assert.equal(history.options[0].author_uid,'1016');
    assert.equal(history.options[1].author_uid,'8418');
    const late=await a('createFollowUp',{...create,options:['A'],operationId:randomUUID()});
    now=Date.parse((await a('round',late)).ends+'T12:00:00Z')+86400000;
    const later=await client('1016');
    try{
      assert.equal((await later('round',late)).phase,'voting');
    }finally{await later('release');}
    now+=15*86400000;
    const last=await client('1016');
    try{
      await assert.rejects(last('ballot',{...late,operationId:randomUUID(),revision:1,choice:0}),denied('aborted'));
      assert.equal((await last('round',late)).phase,'inactive');
    }finally{await last('release');}
    assert((await before.ref.get()).updateTime.isEqual(before.updateTime));
    console.log('Passed thresholds, validation, concurrent duplicate, stale confirmation, tie, ownership, deadline and frozen-result checks.');
  }finally{
    await a('release');
    await (replacement||b)('release');
  }
}
run().catch(e=>{console.error(e.stack?.slice(0,490));process.exitCode=1;});
