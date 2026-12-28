'use strict';

const {hash}=require('../context-review');
const C=require('../contribution-offline');
const Items=require('../contribution-items');
const Voting=require('../contribution-voting');
const rubric=require('../../specs/tasks/Contribution-assessment-fixtures/rubric.json');
const {PROJECT}=require('./join-cutoff');
const positions=new Map(rubric.item_ids.flatMap((group,i)=>group.map((id,j)=>[id,[i,j]])));
const rubricHash=hash(rubric);
const levels=new Set([-100,-80,-60,-40,-20,20,40,60,80,100]);
const keys=['time_hours','experience_normal','experience_person','experience_min','result'];
const contexts=['work','family','private','crisis'];
const nulls=n=>Array(n).fill(null);
const shifts=()=>Object.fromEntries(contexts.map(k=>[k,nulls(10)]));
const reviews='sandboxContributionReviews';
const snapshots='sandboxContributionSnapshots';

function sourceHash(task){
  return hash([task.in_charge_uid,task.completedAt,task.step,task.results,task.marks??[]]);
}

function closed(round,taskDocs){
  return round?.phase==='approved' && !!round.result && taskDocs.some(d=>d.get('status')==='done') &&
    taskDocs.every(d=>['done','canceled','cancelled'].includes(d.get('status')));
}

function makeAction(review){
  const groups=Items.WIDTHS.map(nulls);
  for(const {item,score} of review.effects){
    const [i,j]=positions.get(item);
    groups[i][j]=score;
  }
  const domains=groups.map(group=>{
    const scored=group.filter(x=>x!==null);
    return scored.length?scored.reduce((a,b)=>a+b,0)/scored.length:null;
  });
  return {action_id:review.id,actor_uid:review.profileId,issue_id:review.topicId,
    kind:'task',occurred_at:review.completedAt,closed:true,domains,items:groups,
    ...review.operands,marks:review.marks,historical_snapshot:null};
}

function valuesOf(taxonomy){
  const empty={domains:nulls(10),preferences:nulls(36),shifts:shifts(),items:Items.WIDTHS.map(nulls)};
  if(!taxonomy || (taxonomy.version!=null&&taxonomy.version!=='1.0'))return empty;
  const {domains,items}=taxonomy;
  const valid=(a,n,lo,hi)=>Array.isArray(a)&&a.length===n&&a.every(x=>x===null||Number.isFinite(x)&&x>=lo&&x<=hi);
  if(!valid(domains,10,0,100))return empty;
  try{
    const ordered=Items.validate(items,domains,false);
    const context=taxonomy.contextual_shifts||{};
    return {domains,items:ordered,preferences:valid(taxonomy.conflict_resolution,36,0,100)?taxonomy.conflict_resolution:empty.preferences,
      shifts:Object.fromEntries(contexts.map(k=>[k,valid(context[k],10,-50,50)?context[k]:empty.shifts[k]]))};
  }catch{return empty;}
}

async function reviewedHistory(db,tx,cutoff){
  const docs=(await tx.get(db.collection(reviews))).docs;
  const boards=new Map();
  const accepted=[];
  for(const doc of docs){
    const review=doc.data();
    if(review.withdrawnAt)continue;
    if(review.version!==C.ITEM_VERSION || review.rubricHash!==rubricHash)continue;
    if(review.knownAt>cutoff || review.completedAt>cutoff)continue;
    if(!boards.has(review.topicId)){
      const ref=db.collection('sandboxRounds').doc(review.topicId);
      const [round,tasks]=await Promise.all([tx.get(ref),tx.get(ref.collection('tasks'))]);
      boards.set(review.topicId,{round:round.data(),tasks:tasks.docs});
    }
    const {round,tasks}=boards.get(review.topicId);
    const task=tasks.find(d=>d.id===review.taskId)?.data();
    if(closed(round,tasks)&&task?.status==='done'&&sourceHash(task)===review.sourceHash)accepted.push(review);
  }
  return accepted;
}

async function memberValues(db,tx,members){
  const out={};
  for(let i=0;i<members.length;i+=100){
    const docs=await tx.getAll(...members.slice(i,i+100).map(m=>db.collection('users').doc(m.uid)),
      {fieldMask:['values_taxonomy']});
    for(const doc of docs)out[doc.id]=valuesOf(doc.get('values_taxonomy'));
  }
  return out;
}

function score(snapshot,rows,weights,values){
  const history=Voting.freezeHistory({source_id:'sandbox-reviewed-tasks',cutoff:snapshot.cutoff,
    actions:snapshot.reviews.map(makeAction)});
  const generation=Voting.build(history,{version:Voting.VERSION,calculation_version:C.ITEM_VERSION,
    public_id:snapshot.topicId,weights,
    activation:{cs:Object.fromEntries(contexts.map(k=>[k,null])),cr:nulls(36)},
    members:rows.map(row=>({...row,values:values[row.uid]}))});
  return Object.fromEntries(generation.board.members.map(row=>[row.uid,{
    C:row.C,weight:Math.round(row.voting_weight*1000)/1000}]));
}

async function apply(db,tx,topicId,rows,weights,cutoff,prior=null,joiningUid=null){
  if(db.projectId!==PROJECT)throw Error('Sandbox Contribution requires isolated project.');
  if(prior && (prior.version!==C.ITEM_VERSION || prior.rubricHash!==rubricHash || prior.topicId!==topicId)){
    throw Object.assign(Error('Contribution snapshot policy differs.'),{status:409});
  }
  const accepted=prior?.reviews??await reviewedHistory(db,tx,cutoff);
  const values=await memberValues(db,tx,rows);
  const hashes=Object.fromEntries(Object.entries(values).map(([id,v])=>[id,hash(v)]));
  if(prior){
    const { [joiningUid]:joiningHash, ...incumbents }=hashes;
    if(!joiningHash || hash(incumbents)!==prior.valuesHash){
      throw Object.assign(Error('Member Values changed after publication.'),{status:409});
    }
  }
  const snapshot={topicId,cutoff:prior?.cutoff??cutoff,version:C.ITEM_VERSION,
    rubricHash,reviews:accepted,valuesHash:hash(hashes)};
  return {snapshot,scores:score(snapshot,rows,weights,values)};
}

function handler(ctx){
  const {db,clock,fields,check,requireAdoption,memberTopics,matches,UUID,ID}=ctx;
  return async(actor,data)=>{
    check(db.projectId===PROJECT && actor.moderator,'permission-denied','Contribution reviewer required.');
    const saving=data.command==='reviewContribution';
    fields(data,['command','leaseId','topicId','taskId',...(saving?
      ['operationId','sourceHash','effects','operands','evidence']:[])]);
    check(matches(data.leaseId,UUID)&&matches(data.topicId,ID)&&matches(data.taskId,/^[a-f0-9]{64}$/),
      'invalid-argument','Invalid review target.');
    if(saving){
      const text=x=>typeof x==='string'&&x.trim()&&x.length<=2000;
      check(matches(data.operationId,UUID)&&matches(data.sourceHash,/^[a-f0-9]{64}$/)&&text(data.evidence)&&
        Array.isArray(data.effects)&&data.effects.length<=145,'invalid-argument','Invalid review evidence.');
      fields(data.operands,keys);
      for(const key of keys)check(typeof data.operands[key]==='number'&&Number.isFinite(data.operands[key]),
        'invalid-argument','Measurements must be finite numbers.');
      try{C.force({...data.operands,kind:'task'});}catch{
        check(false,'invalid-argument','Invalid Force measurements.');
      }
      const unique=new Set();
      for(const effect of data.effects){
        fields(effect,['item','score','reason']);
        check(positions.has(effect.item)&&!unique.has(effect.item)&&levels.has(effect.score)&&text(effect.reason),
          'invalid-argument','Invalid or repeated taxonomy item.');
        unique.add(effect.item);
      }
    }

    return db.runTransaction(async tx=>{
      const {binding}=await requireAdoption(tx,actor,data);
      const ref=db.collection('sandboxRounds').doc(data.topicId);
      const [roundDoc,tasks]=await Promise.all([tx.get(ref),tx.get(ref.collection('tasks'))]);
      const round=roundDoc.data();
      const topics=await memberTopics(tx,binding.profileId);
      check(round?.members.includes(binding.profileId)&&topics.has(round.sourceId),
        'permission-denied','Adopt a member of the source public.');
      const row=tasks.docs.find(d=>d.id===data.taskId);
      const task=row?.data();
      check(closed(round,tasks.docs)&&task?.status==='done'&&!!task.completedAt,
        'failed-precondition','Complete or cancel the source tasks before reviewing.');
      const events=await tx.get(db.collection('sandboxActivity').where('targetPath','==',row.ref.path));
      const completion=events.docs.find(doc=>doc.get('kind')==='task.completeTask' &&
        doc.get('profileId')===task.in_charge_uid && doc.get('changes.completedAt')===task.completedAt);
      check(!!completion,'failed-precondition','Missing trusted completion evidence.');
      if(ctx.trial && saving)check(completion.get('accountUid') && completion.get('accountUid')!==actor.uid &&
        binding.profileId!==task.in_charge_uid,'permission-denied','Independent reviewer required.');
      const id=hash([data.topicId,data.taskId]);
      const latest=db.collection(reviews).doc(id);
      const source=sourceHash(task);
      const previous=(await tx.get(latest)).data();
      if(!saving)return {sourceHash:source,step:task.step,results:task.results,completedAt:task.completedAt,
        previous:previous && previous.sourceHash===source ? {effects:previous.effects,operands:previous.operands,evidence:previous.evidence}:null};
      const receipt=db.collection('sandboxActivity').doc(hash([actor.uid,data.operationId]));
      const replay=await tx.get(receipt);
      const digest=hash(data);
      if(replay.exists){
        check(replay.get('digest')===digest,'already-exists','Operation ID already used.');
        return {reviewed:true};
      }
      check(source===data.sourceHash && binding.expiresAt>clock(),'aborted','Source evidence or adoption changed.');
      const marks={member_ids:round.members,entries:(task.marks||[]).map(m=>({
        uid:String(m.uid),tag:m.type==='fool'?'foolish':m.type
      }))};
      try{C.marks(marks);}catch{check(false,'failed-precondition','Source marks need review.');}
      const timestamp=new Date(clock()).toISOString();
      const review={id,version:C.ITEM_VERSION,rubricHash,knownAt:timestamp,topicId:data.topicId,taskId:data.taskId,profileId:task.in_charge_uid,
        completedAt:task.completedAt,sourceHash:source,completionId:completion.id,effects:data.effects,
        operands:data.operands,evidence:data.evidence,marks};
      check(Buffer.byteLength(JSON.stringify(review))<200000,'invalid-argument','Review evidence is too large.');
      tx.create(receipt,{kind:'contribution.review',accountUid:actor.uid,displayName:actor.name,
        profileId:binding.profileId,topicId:data.topicId,timestamp,digest,review,
        operationId:data.operationId,targetPath:latest.path});
      tx.set(latest,review);
      return {reviewed:true};
    });
  };
}

module.exports={rubric,handler,apply,snapshots,makeAction,valuesOf};
