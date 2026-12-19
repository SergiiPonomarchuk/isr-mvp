'use strict';

const {createHash}=require('node:crypto');
const {isDate}=require('../lifecycle');
const key=s=>createHash('sha256').update(s).digest('hex');
const steps=state=>state.proposals?.[state.result?.winner]?.description || [];

// The only two approval paths call this inside the round transaction. The
// step position is part of the identity, even for identically worded steps.
function createWinningTasks(tx,ref,state){
  if(state.phase!=='approved')return;
  const {winner,at}=state.result;
  steps(state).forEach(({step,in_charge_uid,deadline},position)=>{
    const id=key('winning-step/'+ref.id+'/'+winner+'/'+position);
    tx.create(ref.collection('tasks').doc(id),{step,in_charge_uid,deadline:deadline||null,
      winner,position,revision:0,progress:0,results:'',status:'pending',createdAt:at,
      updatedAt:at,completedAt:null});
  });
}

function publicTask(doc,names){
  // No private receipt pointers or visitor attribution in a member's board.
  const marks=row=>(row.marks||[]).map(({uid,type})=>({uid,type}));
  const project=row=>({
    step:row.step,in_charge_uid:row.in_charge_uid,in_charge_name:names.get(row.in_charge_uid)||'#'+row.in_charge_uid,
    deadline:row.deadline,status:row.status,results:row.results,completedAt:row.completedAt,
    marks:marks(row),comments:(row.comments||[]).map(c=>({
      id:c.id,uid:c.uid,author_name:names.get(c.uid)||'#'+c.uid,text:c.text,
      parent_id:c.parent_id,timestamp:c.timestamp,marks:marks(c)
    }))
  });
  const task=doc.data();
  return {id:doc.id,...project(task),revision:task.revision,progress:task.progress,
    updatedAt:task.updatedAt,position:task.position??null,
    subtasks:(task.subtasks||[]).filter(s=>!s.removedAt).map(s=>({id:s.id,...project(s)}))};
}

function locate(task,subtaskId,commentId){
  const item=subtaskId==null?task:task.subtasks?.find(s=>s.id===subtaskId && !s.removedAt);
  return commentId==null?item:item?.comments?.find(c=>c.id===commentId);
}

// A revision covers the whole task tree. Identifiers are resolved again on
// the transaction snapshot. A client never supplies a replacement tree.
async function editTree({tx,audit,task,event,data,check,fields,eligible,actor}){
  const change=data.change;
  const {profileId:uid,timestamp}=event;
  const valid=ok=>check(ok,'invalid-argument','Invalid task change.');
  const permit=ok=>check(ok,'permission-denied','Check assignment.');
  const active=ok=>check(ok,'failed-precondition','Check current status.');
  const id=v=>typeof v==='string' && /^[0-9a-f]{64}$/.test(v);
  const string=(v,n)=>typeof v==='string' && v.trim() && v.length<=n;
  const shape=(...keys)=>fields(change,['action',...keys]);
  const owner=()=>permit(task.in_charge_uid===uid);
  const {action,subtaskId=null,commentId=null}=change||{};
  valid(subtaskId===null||id(subtaskId));
  valid(commentId===null||id(commentId));
  const node=locate(task,subtaskId,null);
  valid(node);
  const receipt=key(actor.uid+'\0'+data.operationId);
  const created=key('item/'+receipt);
  event.kind='task.'+action;
  event.subtaskId=subtaskId;
  const canceled=task.status==='canceled';
  if(action==='cancel'||action==='restore'){
    shape();
    owner();
    active(canceled===(action==='restore'));
    task.status=canceled?'pending':'canceled';
    task.completedAt=null;
    task.progress=0;
    // Retain notes, children, comments and reactions across restoration.
  }else if(action==='addSubtask'){
    shape('assignee','step','deadline');
    owner();
    active(!canceled);
    valid(string(change.step,500) && (change.deadline===null||isDate(change.deadline)));
    await eligible(change.assignee);
    task.subtasks??=[];
    task.subtasks.push({id:created,step:change.step.trim(),in_charge_uid:change.assignee,
      status:'pending',deadline:change.deadline,results:'',completedAt:null,createdAt:timestamp});
    event.subtaskId=created;
  }else if(action==='removeSubtask'){
    shape('subtaskId');
    owner();
    active(!canceled);
    valid(id(subtaskId));
    node.removedAt=timestamp;
  }else if(action==='completeSubtask'||action==='reopenSubtask'){
    shape('subtaskId');
    valid(id(subtaskId));
    permit(node.in_charge_uid===uid);
    const done=action==='completeSubtask';
    active(!canceled && (node.status==='done')!==done);
    node.status=done?'done':'pending';
    node.completedAt=done?timestamp:null;
  }else if(action==='results'){
    shape('subtaskId','results');
    permit(node.in_charge_uid===uid);
    active(!canceled && node.status==='done');
    valid(typeof change.results==='string' && change.results.length<=2000);
    node.results=change.results.trim();
  }else if(action==='comment'){
    shape('subtaskId','parentId','text');
    const {parentId,text}=change;
    valid(string(text,2000) && (parentId===null||id(parentId)));
    active(!canceled||!subtaskId);
    node.comments??=[];
    const parent=parentId && node.comments.find(c=>c.id===parentId);
    valid(parentId===null||parent);
    const depth=parent?parent.depth+1:0;
    valid(depth<=32);
    node.comments.push({id:created,uid,text:text.trim(),timestamp,parent_id:parentId,depth});
    event.commentId=created;
    event.content=text.trim();
  }else if(action==='reaction'){
    shape('subtaskId','commentId','type','add');
    const {type,add}=change;
    valid(['good','funny','flood','rude','fool'].includes(type) && typeof add==='boolean');
    const target=locate(task,subtaskId,commentId);
    valid(target);
    active(commentId ? !canceled||!subtaskId : !canceled && node.status==='done');
    target.marks??=[];
    const mine=target.marks.filter(m=>m.uid===uid);
    const existing=mine.find(m=>m.type===type);
    if(add){
      active(!existing && mine.length<2);
      target.marks.push({uid,type,receipt});
    }else{
      active(existing);
      const original=(await tx.get(audit.doc(existing.receipt))).data();
      permit(original?.accountUid===actor.uid && original.taskId===event.taskId &&
        original.topicId===event.topicId && original.profileId===uid);
      target.marks=target.marks.filter(m=>m!==existing);
      event.kind='task.withdraw';
    }
    Object.assign(event,{commentId,type});
  }else valid(false);
  task.updatedAt=timestamp;
  task.revision++;
  valid(Buffer.byteLength(JSON.stringify(task))<750000);
  event.revision=task.revision;
  if(action!=='comment')event.change=change;
}

// Moderator privileges cover individual comments and marks only. Never
// delete a task, its descendants or a newer mark at the same location.
async function redactTask(tx,actor,id,record,{db,audit,clock,check}){
  if(record.removedAt)return {removed:false};
  const ref=db.collection('sandboxRounds').doc(record.topicId).collection('tasks').doc(record.taskId);
  const task=(await tx.get(ref)).data();
  const node=task && locate(task,record.subtaskId,record.commentId);
  check(node && ref.path===record.targetPath,'failed-precondition','Target unavailable.');
  const at=new Date(clock()).toISOString();
  if(record.kind==='task.comment'){
    check(node.id===key('item/'+id),'failed-precondition','Comment changed.');
    node.text='[Removed]';
    node.removedAt=at;
  }else{
    const marks=(node.marks||[]).filter(m=>m.receipt!==id);
    if(marks.length===(node.marks||[]).length)return {removed:false};
    node.marks=marks;
  }
  task.updatedAt=at;
  task.revision++;
  tx.set(ref,task);
  tx.update(audit.doc(id),{content:'[Removed]',removedAt:at,removedBy:actor.uid,removedByDisplayName:actor.name});
  return {removed:true};
}

module.exports={steps,createWinningTasks,publicTask,editTree,redactTask};
