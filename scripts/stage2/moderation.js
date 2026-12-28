'use strict';

const {FieldPath}=require('firebase-admin/firestore');
const {hash}=require('../../functions/context-review');
const {isDate}=require('../../functions/lifecycle');
const {PROJECT}=require('../../functions/sandbox/join-cutoff');
const {fieldsByGroup,sourceVersion}=require('./profile');

const receiptId=/^[a-f0-9]{64}$/;
const days=['from','to'];
const filterFields=[...days,'kind','visitor','profile'];
const types=['discussion','task','voting','profile','contribution','issue','correction'];
const family=kind=>kind.startsWith('thread.')?'discussion':kind.startsWith('round.')?'voting':kind.split('.')[0];
const visitorOf=name=>/^Local visitor [a-f0-9]{24}$/.test(name||'')?name.slice(14):'';
const postKinds=['thread.post','thread.reply'];
const markKinds=['thread.reaction','task.reaction'];
const contentKinds=[...postKinds,...markKinds,'task.comment'];
const validTaskId=receiptId;
const stamp=(date,end=false)=>date+(end?'T23:59:59.999Z':'T00:00:00.000Z');

function safeRow(id,record,state){
  const kind=String(record.kind||'');
  const uid=String(record.profileId||'');
  const group=String(record.group||'');
  const topic=String(record.topicId||'');
  return {id,kind,profileId:/^\d{1,9}$/.test(uid)?uid:'',topicId:/^[\w-]{1,128}$/.test(topic)?topic:'',
    taskId:validTaskId.test(record.taskId)?record.taskId:'',
    group:Object.hasOwn(fieldsByGroup,group)?group:'',
    sourceReceipt:receiptId.test(record.sourceId)?record.sourceId:'',
    timestamp:record.timestamp,visitor:visitorOf(record.displayName),status:state?.status||
      (record.removedAt?'removed':kind.startsWith('correction.')?record.status:'recorded')};
}

function moderation(ctx){
  const {db,clock,requireAdoption,fields,check,matches,UUID,ID}=ctx;
  const audit=db.collection('sandboxActivity');
  const states=db.collection('sandboxModerationState');
  const valid=(ok,message='Invalid moderator request.')=>check(ok,'invalid-argument',message);

  function validate(filter,owner){
    fields(filter,filterFields,owner?['account','name']:[]);
    if(owner){
      valid(filter.visitor==='');
      valid(filter.account===undefined||filter.account===''||matches(filter.account,ID));
      valid(filter.name===undefined||typeof filter.name==='string'&&filter.name.length<=200);
    }
    for(const key of filterFields)valid(typeof filter[key]==='string');
    for(const key of days)valid(isDate(filter[key]),'Use UTC calendar dates.');
    valid(filter.from<=filter.to,'The date range is reversed.');
    valid(filter.kind===''||types.includes(filter.kind));
    valid(filter.visitor===''||/^[a-f0-9]{24}$/.test(filter.visitor));
    valid(filter.profile===''||/^[1-9]\d{0,8}$/.test(filter.profile));
  }

  async function rows(tx,filter,after,exporting,owner){
    validate(filter,owner);
    if(after!==undefined){
      fields(after,['timestamp','id']);
      valid(matches(after.id,receiptId) && typeof after.timestamp==='string' &&
        /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(after.timestamp) &&
        after.timestamp>=stamp(filter.from) && after.timestamp<=stamp(filter.to,true));
    }
    const result=[];
    let cursor=after,more=false,scanned=0;
    const scanLimit=exporting?5000:250, limit=exporting?500:25;
    const query=audit.where('timestamp','>=',stamp(filter.from)).where('timestamp','<=',stamp(filter.to,true))
      .orderBy('timestamp','desc').orderBy(FieldPath.documentId(),'desc');
    do{
      const batch=await tx.get((cursor?query.startAfter(cursor.timestamp,cursor.id):query).limit(50));
      more=batch.size===50;
      for(const doc of batch.docs){
        const row=doc.data();
        scanned++;
        cursor={timestamp:row.timestamp,id:doc.id};
        if(typeof row.kind!=='string'||!types.includes(family(row.kind)))continue;
        if(filter.kind && family(row.kind)!==filter.kind)continue;
        if(filter.profile && String(row.profileId)!==filter.profile)continue;
        if(filter.visitor && visitorOf(row.displayName)!==filter.visitor)continue;
        if(filter.account && row.accountUid!==filter.account)continue;
        if(filter.name && row.displayName!==filter.name)continue;
        result.push(doc);
        if(!exporting&&result.length===limit){more=true;break;}
        if(exporting&&result.length>limit)return {tooBroad:true};
      }
      if(!exporting&&result.length===limit)break;
    }while(more&&scanned<scanLimit);
    if(exporting&&more)return {tooBroad:true};
    const meta=result.length?await tx.getAll(...result.map(doc=>states.doc(doc.id))):[];
    const entries=result.map((doc,i)=>{
      const record=doc.data();
      const entry=safeRow(doc.id,record,meta[i].data());
      if(owner){
        entry.visitor='';
        if(!exporting){
          entry.account=record.accountUid;
          entry.name=record.displayName;
        }
      }
      return entry;
    });
    if(exporting){
      const publicFilter=Object.fromEntries(filterFields.map(key=>[key,filter[key]]));
      return {report:{format:'sandbox-audit-redacted-1',filter:publicFilter,entries}};
    }
    return {entries,...(more?{next:cursor}:{})};
  }

  async function inspect(tx,id){
    const original=audit.doc(id),stateRef=states.doc(id);
    const [doc,stateDoc]=await tx.getAll(original,stateRef);
    const record=doc.data(),state=stateDoc.data();
    check(record,'not-found','Audit receipt not found.');
    const base=safeRow(id,record,state);
    const blocked=(message,extra={})=>({base,record,stateRef,state,message,...extra});
    if(record.removedAt && !state)return blocked('Previously removed. No reversible record is available.');
    const topic=matches(record.topicId,ID)?record.topicId:null;
    if(contentKinds.includes(record.kind)){
      if(!topic||state && !['hidden','restored'].includes(state.status))return blocked('Content target unavailable.');
      const comment=record.kind==='task.comment';
      const taskTarget=comment||record.kind==='task.reaction';
      const marked=markKinds.includes(record.kind);
      const item=String(record.targetPath||'').split('/').at(-1);
      let ref;
      if(taskTarget){
        if(!validTaskId.test(record.taskId))return blocked('Task target unavailable.');
        ref=db.collection('sandboxRounds').doc(topic).collection('tasks').doc(record.taskId);
      }else if(record.seedId){
        if(!marked||!matches(record.seedId,ID))return blocked('Only a visitor reaction can change on imported content.');
        ref=db.collection('sandboxThreads').doc(topic).collection('seedMarks').doc(record.seedId);
      }else{
        if(!receiptId.test(item)||!marked&&item!==id)return blocked('Discussion target unavailable.');
        ref=db.collection('sandboxThreads').doc(topic).collection('posts').doc(item);
      }
      if(ref.path!==record.targetPath)return blocked('Receipt and target disagree.');
      const target=await tx.get(ref);
      const tree=target.data();
      let node=tree;
      if(taskTarget){
        if(record.subtaskId)node=node?.subtasks?.find(row=>row.id===record.subtaskId&&!row.removedAt);
        if(record.commentId)node=node?.comments?.find(row=>row.id===record.commentId);
      }
      if(!node)return blocked('The target or its parent is unavailable.');
      const hidden=state?.status==='hidden';
      const markKey=taskTarget?'receipt':'id';
      const marks=node.marks??[];
      const mark=marks.find(m=>m[markKey]===id&&String(m.uid)===String(record.profileId)&&m.type===record.type);
      if(marked){
        if(hidden && (!state.backup || node.removed || node.removedAt || marks.some(m=>m[markKey]===id ||
          String(m.uid)===String(record.profileId)&&m.type===record.type) ||
          marks.filter(m=>String(m.uid)===String(record.profileId)).length>=2)){
          return blocked('A later change prevents safe restoration.');
        }
        if(!hidden&&!mark)return blocked('The original reaction is no longer present.');
      }else if(String(node.uid)!==String(record.profileId)||
        comment && (!record.commentId||node.id!==record.commentId)||
        hidden && (typeof state.backup?.text!=='string'||(comment?!node.removedAt:!node.removed))||
        !hidden && (node.removed||node.removedAt||typeof node.text!=='string')){
        return blocked('The original content is unavailable.');
      }
      return {...blocked(hidden?'Restore this exact visitor action.':'Hide this visitor action and preserve its replies.'),
        action:hidden?'restore':'hide',ref,target,tree,node,marked,mark,markKey,taskTarget,comment,
        content:marked?'':hidden?'':node.text};
    }
    if(['profile.save','profile.restore'].includes(record.kind)){
      if(state || !Object.hasOwn(fieldsByGroup,record.group) || !/^[1-9]\d{0,8}$/.test(record.profileId))
        return blocked('This edit is no longer correctable.');
      const ref=db.collection('sandboxProfileEdits').doc(record.profileId);
      const [target,user]=await tx.getAll(ref,db.collection('users').doc(record.profileId));
      const data=target.data();
      if(ref.path!==record.targetPath||!user.exists||user.get('sandboxEligible')!==true||
        data?.source!==record.source||sourceVersion(user)!==record.source||
        (data.sectionRevisions?.[record.group]??data.revision)!==record.revision||
        hash(data.sections?.[record.group]??null)!==hash(record.values??null)){
        return blocked('The original source or this section changed. Later edits are preserved.');
      }
      return {...blocked('Restore the prior value of this section.'),action:'revert',ref,target};
    }
    if(record.kind==='contribution.review'){
      if(state || !receiptId.test(record.review?.id||''))return blocked('The assessment is no longer correctable.');
      const ref=db.collection('sandboxContributionReviews').doc(record.review.id);
      const target=await tx.get(ref);
      if(!target.exists||target.get('withdrawnAt')||hash(target.data())!==hash(record.review)){
        return blocked('A later assessment is current. It will be preserved.');
      }
      return {...blocked('Withdraw this assessment from future scoring. Existing publics retain it.'),
        action:'withdraw',ref,target};
    }
    const roundRef=topic?db.collection('sandboxRounds').doc(topic):null;
    const round=roundRef?(await tx.get(roundRef)).data():null;
    const dependencies=[];
    if(round){
      dependencies.push('Public members · '+round.members.length,
        'Ballots · '+Object.keys(round.ballots||{}).length,
        'Active support · '+Object.keys(round.support||{}).length);
      if(validTaskId.test(record.taskId)){
        const task=(await tx.get(roundRef.collection('tasks').doc(record.taskId))).data();
        if(task)dependencies.push('Task status · '+task.status,
          'Task revision · '+task.revision,'Subtasks · '+(task.subtasks||[]).length,
          'Task comments · '+(task.comments||[]).length);
      }
    }
    return blocked(round?.result?'The round has a frozen result. Review dependencies without changing it.':
      'This action requires dependency review and cannot be reversed here.',
      {phase:round?.phase??null,frozen:!!round?.result,dependencies});
  }

  const token=view=>hash([view.base.id,view.action,view.state??null,
    view.target.updateTime.seconds,view.target.updateTime.nanoseconds]);

  function change(tx,view,id,timestamp){
    const {record,action,ref,target,stateRef,tree,node,marked,mark,markKey,taskTarget,comment}=view;
    const state={status:{hide:'hidden',restore:'restored',revert:'reverted',withdraw:'withdrawn'}[action],timestamp};
    if(action==='withdraw')tx.update(ref,{withdrawnAt:timestamp});
    else if(action==='revert'){
      const data=target.data(),sections={...data.sections};
      if(record.previous==null)delete sections[record.group];
      else sections[record.group]=record.previous;
      const revision=data.revision+1;
      tx.update(ref,{sections,revision,sectionRevisions:{...data.sectionRevisions,[record.group]:revision}});
    }else{
      state.backup=action==='hide' ? marked?{mark}:{text:node.text} : view.state.backup;
      if(marked){
        node.marks=action==='hide' ? node.marks.filter(m=>m[markKey]!==id) : [...node.marks,state.backup.mark];
      }else{
        node.text=action==='hide'?(comment?'[Removed]':''):state.backup.text;
        if(comment){
          if(action==='hide')node.removedAt=timestamp;
          else delete node.removedAt;
        }else node.removed=action==='hide';
      }
      if(taskTarget){
        tree.revision++;
        tree.updatedAt=timestamp;
        tx.set(ref,tree);
      }else{
        // Merge only moderated fields, including reactions attached to an imported message overlay.
        tx.update(ref,marked?{marks:node.marks}:{text:node.text,removed:node.removed});
      }
    }
    tx.set(stateRef,state);
    return state.status;
  }

  return async(actor,data)=>{
    check(actor.moderator&&db.projectId===PROJECT,'permission-denied','Sandbox moderator required.');
    const sampling=['moderationAudit','exportAudit'].includes(data.command);
    const applying=data.command==='applyCorrection';
    const keys=['command','leaseId'];
    if(sampling){
      const list=data.command==='moderationAudit';
      fields(data,[...keys,'filter'],list?['after']:[]);
    }else{
      fields(data,[...keys,'id',...(applying?['reason','operationId','preview']:[])]);
      valid(matches(data.id,receiptId));
      if(applying)valid(typeof data.reason==='string'&&data.reason.trim()&&data.reason.length<=500&&
        matches(data.operationId,UUID)&&matches(data.preview,receiptId),'A reason and current preview are required.');
    }
    valid(matches(data.leaseId,UUID));
    return db.runTransaction(async tx=>{
      const {binding}=await requireAdoption(tx,actor,data);
      if(sampling){
        const result=await rows(tx,data.filter,data.after,data.command==='exportAudit',actor.accountOwner);
        check(binding.expiresAt>clock(),'failed-precondition','Adoption ended.');
        return result;
      }
      const receipt=audit.doc(hash(['sandbox-correction',actor.uid,data.operationId??'preview']));
      const digest=hash(data);
      if(applying){
        const prior=await tx.get(receipt);
        if(prior.exists){
          check(prior.get('digest')===digest,'already-exists','Correction operation ID used.');
          return {status:prior.get('status'),topicId:prior.get('topicId')};
        }
      }
      const snapshot=await inspect(tx,data.id);
      if(!applying)return {entry:snapshot.base,message:snapshot.message,action:snapshot.action??null,
        preview:snapshot.action?token(snapshot):null,content:snapshot.content??'',phase:snapshot.phase??null,
        frozen:snapshot.frozen===true,dependencies:snapshot.dependencies??[]};
      check(snapshot.action&&token(snapshot)===data.preview,'aborted','Target or dependencies changed. Preview again.');
      check(binding.expiresAt>clock(),'failed-precondition','Adoption ended.');
      const timestamp=new Date(clock()).toISOString();
      const status=change(tx,snapshot,data.id,timestamp);
      const topicId=snapshot.base.topicId||null;
      tx.create(receipt,{kind:'correction.'+snapshot.action,profileId:binding.profileId,
        accountUid:actor.uid,displayName:actor.name,leaseId:data.leaseId,
        operationId:data.operationId,targetPath:snapshot.record.targetPath||audit.doc(data.id).path,
        digest,sourceId:data.id,reason:data.reason.trim(),topicId,status,timestamp});
      return {status,topicId};
    },{readOnly:!applying});
  };
}

module.exports={moderation};
