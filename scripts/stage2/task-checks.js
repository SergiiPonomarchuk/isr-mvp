'use strict';
// After governance-checks.js on 18089 only. Synthetic accounts and public.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {makeSandbox,PROJECT}=require('../../functions/sandbox/operations');
const {readers}=require('./read');
const {newRound}=require('../../functions/sandbox/rounds');
assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18089');
const db=getFirestore(initializeApp({projectId:PROJECT}));
const weights={'1016':3,'8418':3,'1':4};
const source='stage4-public';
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
  let a=await client('1016'), b=await client('8418',true);
  const ref=db.collection('discussions').doc(source);
  const original=await ref.get();
  assert(original.exists);
  const rounds=db.collection('sandboxRounds');
  const create=()=>a('createFollowUp',{operationId:randomUUID(),topicId:source,title:'Test '+randomUUID(),
    description:'Check tasks',location:'Bilim',options:[]});
  const topic=await create();
  const round=rounds.doc(topic.topicId);
  const op=(fields={})=>({...topic,operationId:randomUUID(),...fields});
  const proposal={title:'Build a ramp',cost:'100',funding_source:'City',resources:[],
    steps:['1016','8418'].map(in_charge_uid=>({step:'Check slope',in_charge_uid}))};
  const support=async revision=>{
    const args=op({revision,confirm:false});
    assert((await a('support',args)).confirm);
    return {...args,confirm:true};
  };
  try{
    await assert.rejects(a('todo',topic),denied('failed-precondition'));
    await a('propose',op({revision:0,proposal}));
    await a('support',await support(1));
    await a('ballot',op({revision:2,choice:0}));
    const confirm=await support(3);
    await Promise.all([a('support',confirm),a('support',confirm)]);
    console.log('Frozen');
    const frozen=(await round.get()).data();
    const board=()=>a('todo',topic);
    const first=async()=>(await board()).tasks[0];
    const initial=await board();
    assert.equal(initial.manual,false);
    assert.deepEqual(initial.tasks.map(t=>t.in_charge_uid),['1016','8418']);
    assert.equal(new Set(initial.tasks.map(t=>t.id)).size,2);
    const manual={step:'Delivery',assignee:'1016',deadline:null};
    await assert.rejects(a('addTask',op(manual)),denied('failed-precondition'));
    const taskId=initial.tasks[0].id;
    const act=async(user,command,data={},revision)=>
      user(command,op({taskId,revision:revision??(await first()).revision,...data}));
    const edit=(user,action,fields={})=>act(user,'editTask',{change:{action,...fields}});
    console.log('Auto-created');
    const stale=op({taskId,revision:0,progress:52,results:'Half'});
    await Promise.all([a('progressTask',stale),a('progressTask',stale)]);
    assert.equal((await first()).revision,1);
    await assert.rejects(a('progressTask',{...stale,progress:90}),denied('already-exists'));
    await assert.rejects(act(a,'assignTask',{assignee:'8418'},0),denied('aborted'));
    await assert.rejects(act(b,'completeTask',{results:''}),denied('permission-denied'));
    await assert.rejects(edit(b,'cancel'),denied('permission-denied'));
    await assert.rejects(edit(a,'addSubtask',{...manual,assignee:'999999'}),denied('invalid-argument'));
    await assert.rejects(edit(a,'addSubtask',{...manual,deadline:'2027-02-29'}),denied('invalid-argument'));
    await edit(a,'addSubtask',{...manual,assignee:'8418'});
    const subtaskId=(await first()).subtasks[0].id;
    await assert.rejects(edit(a,'completeSubtask',{subtaskId}),denied('permission-denied'));
    await edit(b,'completeSubtask',{subtaskId});
    await edit(b,'results',{subtaskId,results:'Checked'});
    console.log('Assigned');
    const comment={subtaskId,parentId:null,text:'Original'};
    await edit(a,'comment',comment);
    const child=async()=>(await first()).subtasks[0];
    const commentId=(await child()).comments[0].id;
    await assert.rejects(edit(a,'comment',{...comment,subtaskId:null,parentId:commentId}),denied('invalid-argument'));
    await edit(b,'comment',{...comment,parentId:commentId,text:'Reply'});
    const mark={subtaskId,commentId,type:'good',add:true};
    await edit(a,'reaction',mark);
    await edit(a,'reaction',{...mark,type:'funny'});
    await assert.rejects(edit(a,'reaction',{...mark,type:'rude'}),denied('failed-precondition'));
    await a('release');
    const old=a;
    a=await client('1016');
    await assert.rejects(old('todo',topic),denied('failed-precondition'));
    await assert.rejects(edit(a,'reaction',{...mark,add:false}),denied('permission-denied'));
    const record=async kind=>(await db.collection('sandboxActivity').where('topicId','==',topic.topicId).get())
      .docs.find(d=>d.get('kind')===kind && (kind!=='task.comment'||d.get('commentId')===commentId)).id;
    const id=await record('task.comment');
    await assert.rejects(a('remove',{id}),denied('permission-denied'));
    await b('remove',{id});
    await b('remove',{id:await record('task.reaction')});
    assert.deepEqual((await child()).comments.map(c=>c.text),['[Removed]','Reply']);
    assert.equal((await child()).comments[0].marks.length,1);
    await assert.rejects(b('remove',{id:await record('task.addSubtask')}),denied('not-found'));
    await edit(a,'cancel');
    await assert.rejects(edit(b,'reopenSubtask',{subtaskId}),denied('failed-precondition'));
    await assert.rejects(act(a,'completeTask',{results:''}),denied('failed-precondition'));
    await edit(a,'restore');
    await edit(b,'reopenSubtask',{subtaskId});
    assert.equal((await child()).results,'Checked');
    await act(a,'assignTask',{assignee:'8418'});
    await assert.rejects(act(a,'completeTask',{results:'no'}),denied('permission-denied'));
    await act(b,'completeTask',{results:'Completed'});
    assert.equal((await first()).progress,100);
    await edit(b,'results',{results:'Verified',subtaskId:null});
    await act(b,'reopenTask');
    assert.equal((await first()).results,'Verified');
    assert.equal((await first()).completedAt,null);
    assert.equal((await first()).progress,0);
    assert(!/accountUid|leaseId|receipt|removedBy/.test(JSON.stringify(await board())));
    await edit(b,'removeSubtask',{subtaskId});
    assert.equal((await first()).subtasks.length,0);
    assert.equal((await round.collection('tasks').doc(taskId).get()).get('subtasks')[0].comments.length,2);
    assert.deepEqual((await round.get()).data(),frozen);
    console.log('Lifecycle');
    const label=rounds.doc('follow-'+randomUUID());
    await label.create({...newRound(source,weights,'Manual steps',['A'],now),phase:'approved',result:frozen.result});
    const add=op({...manual,topicId:label.id});
    await Promise.all([a('addTask',add),a('addTask',add)]);
    assert.equal((await a('todo',{topicId:label.id})).tasks.length,1);
    console.log('Manual');
    const late=await create();
    await a('propose',{...op({proposal,revision:0}),...late});
    const due=rounds.doc(late.topicId);
    await due.update({phase:'voting',ends:'2020-01-01',ballots:{'1016':0}});
    await Promise.all([a('round',late),b('round',late)]);
    assert.equal((await a('todo',late)).tasks.length,2);
    assert(original.updateTime.isEqual((await ref.get()).updateTime));
    console.log('Passed manual and deadline creation, duplicate and stale edits, ownership, progress, transfer, restoration, subtask, reply, mark, moderation, audit privacy and frozen history.');
  }finally{await a('release');await b('release');}
}
test().catch(e=>{console.error(e.stack.slice(0,340),e.stack.split('\n').filter(l=>l.includes('stage2')||l.includes('sandbox/')).slice(-3));process.exitCode=1;});
