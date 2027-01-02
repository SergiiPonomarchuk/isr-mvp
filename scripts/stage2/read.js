'use strict';
const {relations}=require('../../functions/profile-data');


const {FieldPath} = require('firebase-admin/firestore');
const {view} = require('../../functions/sandbox/rounds');
const {activeChat} = require('../../functions/sandbox/participation');
const {phaseOf, isExpired, todayIn} = require('../../functions/lifecycle');

const pick = (row, keys) => Object.fromEntries(keys.split(' ').filter(k=>row?.[k] != null &&
  ['string','boolean','number'].includes(typeof row[k])).map(k=>[k,row[k]]));
const list = (rows, keys) => (Array.isArray(rows) ? rows : []).map(row=>pick(row,keys));
const numbers = a => Array.isArray(a) ? a.map(v=>Number.isFinite(v) ? v : null) : [];
const vector = raw => {
  if (!raw) return null;
  const items = Array.isArray(raw.items) ? numbers(raw.items) : Object.fromEntries(
    Object.entries(raw.items || {}).filter(([k])=>/^d([1-9]|10)$/.test(k)).map(([k,v])=>[k,numbers(v)]));
  const shifts = Object.fromEntries(Object.entries(raw.contextual_shifts || {})
    .filter(([k])=>/^[a-z_]+$/.test(k)).map(([k,v])=>[k,numbers(v)]));
  return {items,domains:numbers(raw.domains),conflict_resolution:numbers(raw.conflict_resolution),
    contextual_shifts:shifts};
};

// Project only display text. P2 assigns "city houses" to Andim families.
// HOME does not depend on a property record or on the order of the anchors.
function anchorLabels(rows){
  const text=x=>typeof x==='string'?x.trim():'';
  return (Array.isArray(rows)?rows:[]).map(row=>{
    const type=text(row?.type);
    const address=text(row?.address),place=text(row?.place);
    const parts=[];
    if(type==='home'){
      const kind=text(row.unit_type);
      const building=text(row.building);
      const unit=Number.isSafeInteger(row.unit)&&row.unit>0?row.unit:null;
      const andim=kind==='city houses'||kind==='Andim'||address==='Andim';
      const street=address==='Andim'&&building?building:address||building||place;
      if(andim)parts.push('Andim');
      if(street&&street!=='Andim')parts.push(street);
      if(!andim&&unit)parts.push((kind==='apartments'?'flat ':'house ')+unit);
    }else{
      if(type==='work'&&place&&place!==address)parts.push(place);
      parts.push(address||place);
      if(type==='property')parts.push(text(row.use));
    }
    return {type,place:parts.filter(Boolean).join(', ')};
  });
}

function profile(row) {
  const taxonomy = vector(row.values_taxonomy);
  return {...pick(row,'uid firstName lastName displayName birthDate gender nationality values_description'),
    socialRelations:relations(list(row.socialRelations,'type relative tie')),post:list(row.post,'job department place'),skills:list(row.skills,'name type educationLevel specialization time'),
    geography:anchorLabels(row.geography),features:(row.features || []).filter(x=>typeof x==='string'),
    values_taxonomy:taxonomy, taxonomyVersion:pick(row.values_taxonomy,'version').version ?? null,
    known:taxonomy ? Object.values(taxonomy.items).flat().filter(Number.isFinite).length : null};
}
function action(row) {
  return {...pick(row,'action_id action_name action_text action_type issue_id issue_name created_at complexity '+
    'time_hours result_factor sentiment_scalar type_weight uid'),marks:list(row.marks,'uid mark'),
    vector_data:vector(row.vector_data)};
}
const task = row=>({...pick(row,'id step in_charge_uid in_charge_name deadline status progress results revision completedAt updatedAt'),
  subtasks:list(Array.isArray(row.subtasks)?row.subtasks.filter(item=>!item?.removedAt):row.subtasks,'id step status deadline in_charge_uid')});
const member = row=>pick(row,'user_id displayName microcommunity_id relevance_score expertise_score contribution_score '+
  'isr_score D_score G_score S_score X_score');
const getAll = (tx,refs,mask)=>refs.length ? tx.getAll(...refs,...(mask ? [{fieldMask:mask.split(' ')}] : [])) : [];
const PAGE = 25;
const scoringFields = 'w_relevance w_expertise w_contribution w_demographic w_geographic w_semantic w_social';

async function contributionChanges(db, tx, id, round, members, docs) {
  const changes = new Map();
  if (!round || round.sourceId !== id) return changes;
  const {snapshots} = require('../../functions/sandbox/contribution');
  const [snapshot, issue] = await tx.getAll(db.collection(snapshots).doc(id),
    db.collection('issues').doc(id), {fieldMask:['version','reviews',...scoringFields.split(' ')]});
  const reviews = snapshot.get('reviews');
  if (!Array.isArray(reviews) || !reviews.length) return changes;
  const weights = pick(issue.data(), scoringFields);
  if (!['w_relevance','w_expertise','w_contribution'].every(key=>Number.isFinite(weights[key]))) return changes;
  const records = await tx.get(members.select('user_id','relevance_score','expertise_score','contribution_score'));
  const byUid = new Map(records.docs.map(doc=>[String(doc.get('user_id')),doc]));
  const inputs = round.members.map(uid=>({uid,R:byUid.get(uid)?.get('relevance_score'),
    E:byUid.get(uid)?.get('expertise_score'),C:byUid.get(uid)?.get('contribution_score')}));
  if (inputs.some(row=>![row.R,row.E,row.C].every(Number.isFinite))) return changes;
  const {aggregate} = require('../../functions/contribution-voting');
  const version = snapshot.get('version');
  const published = aggregate(inputs,weights,version).members;
  const roundWeight = value=>Math.round(value*1000)/1000;
  if (!published.every(row=>roundWeight(row.voting_weight)===round.weights[row.uid])) return changes;
  const without = aggregate(inputs.map(row=>({...row,C:0})),weights,version).members;
  const baseline = new Map(without.map(row=>[row.uid,roundWeight(row.voting_weight)]));
  const reviewedByProfile = new Map();
  for (const review of reviews) reviewedByProfile.set(review.profileId,(reviewedByProfile.get(review.profileId)||0)+1);
  for (const doc of docs) {
    const uid = String(doc.get('user_id'));
    const before = baseline.get(uid), after = round.weights[uid];
    const reviewed = reviewedByProfile.get(uid)||0;
    if (before!==undefined && (before!==after || reviewed)) changes.set(uid,{before,after,reviewed});
  }
  return changes;
}

// Most imported discussions have no closure and many have no issue.
// Query only authorized IDs in the current transaction. A missing record
// stays absent even when the service returns a different document order.
async function sparseRows(tx, collection, ids, mask) {
  const rows = new Map();
  for (let i=0;i<ids.length;i+=30) {
    const page = await tx.get(collection.where(FieldPath.documentId(),'in',ids.slice(i,i+30))
      .select(...mask.split(' ')));
    for (const doc of page.docs) rows.set(doc.id,doc.data());
  }
  return rows;
}

async function dashboard(ctx, tx, uid, actor) {
  const {db,clock,membershipSnapshot} = ctx;
  // Authorize and render from the same transaction. Never cache by visitor.
  const {topics, rows:members, publics} = await membershipSnapshot(tx,uid,true);
  const idList = [...topics];
  const docs = (name,mask)=>getAll(tx,idList.map(id=>db.collection(name).doc(id)),mask);
  const [self, original, issues, closures, rounds, actions] = await Promise.all([
    tx.get(db.collection('users').doc(uid)),
    docs('discussions','topic creator_uid created_at status ends independentSandbox last_message_timestamp last_message_text last_message_sender_uid last_message_sender_name message_count '+scoringFields),
    sparseRows(tx,db.collection('issues'),idList,'title submitter_id status ends options tasks votes description created_at '+scoringFields),
    sparseRows(tx,db.collection('sandboxThreads'),idList,'closedAt'),
    tx.get(db.collection('sandboxRounds').where('members','array-contains',uid)),
    tx.get(db.collection('actions').where('uid','in',[uid,Number(uid)]))
  ]);
  ctx.check(self.get('sandboxEligible')===true,'permission-denied','Profile unavailable.');
  const byId=new Map(publics.map(doc=>[doc.id,doc]));
  const byTopic=new Map();
  for(const row of members.docs){
    const m=member(row.data());
    const doc=byId.get(String(m.microcommunity_id));
    if(!doc?.exists||String(doc.get('microcommunity_id'))!==doc.id)continue;
    byTopic.set(String(doc.get('issue_id')),{...m,count:doc.get('member_count')});
  }
  const entries=[];
  const scoringById=new Map(original.map(d=>[d.id,{...pick(d.data(),scoringFields),...pick(issues.get(d.id),scoringFields)}]));
  for (const d of original) {
    if (!d.exists || !byTopic.has(d.id) || d.get('independentSandbox')===true) continue;
    const issue=issues.get(d.id), disc=d.data(), closed=closures.has(d.id);
    const phase=phaseOf(disc,issue);
    const open=activeChat(disc,issue,closed,clock());
    entries.push({id:d.id,sourceId:d.id,origin:'imported',member:byTopic.get(d.id),
      phase:phase==='chat' && !open ? 'closed' : phase,closed,
      title:disc.topic || issue?.title || d.id,...scoringById.get(d.id),...pick(disc,'creator_uid created_at ends message_count '+
        'last_message_text last_message_timestamp last_message_sender_uid last_message_sender_name'),
      ...pick(issue,'description submitter_id'),options:list(issue?.options,'label score description budget'),
      selection:issue?.votes?.[uid] ?? null,tasks:(issue?.tasks || []).map(task)});
  }
  for (const doc of rounds.docs) {
    const raw=doc.data(), m=byTopic.get(raw.sourceId);
    if (!m || !Object.hasOwn(raw.weights,uid) || !idList.includes(raw.sourceId)) continue;
    const {followUp,...summary}=view(raw,uid);
    const mayChange=async key=>{
      const ref=raw[key]?.[uid];
      if(!ref)return true;
      const receipt=await tx.get(db.collection('sandboxActivity').doc(ref));
      return receipt.get('accountUid')===actor.uid && receipt.get('topicId')===doc.id && receipt.get('profileId')===uid;
    };
    const canVote=raw.weights[uid]>0 && await mayChange('ballotOwners');
    const canSupport=raw.weights[uid]>0 && await mayChange('supportOwners');
    const eligible=raw.phase==='voting' && !isExpired(raw.ends,todayIn(undefined,new Date(clock())));
    const originalItem=entries.find(e=>e.origin==='imported' && e.id===raw.sourceId);
    const tasks=raw.phase==='approved' ? (await tx.get(doc.ref.collection('tasks').orderBy('createdAt')))
      .docs.map(d=>({...task(d.data()),id:d.id})) : [];
    entries.push({...summary,...(doc.id===raw.sourceId ? scoringById.get(doc.id) : {}),origin:'sandbox',id:doc.id,sourceId:raw.sourceId,member:m,eligible,
      creator_uid:followUp?.author??originalItem?.creator_uid,description:followUp?.description??originalItem?.description,
      location:followUp?.location,expired:isExpired(raw.ends,todayIn(undefined,new Date(clock()))),canVote,canSupport,created_at:raw.createdAt,
      options:raw.options.map((label,i)=>{
        const opt=raw.proposals?.[i];
        return {label,score:summary.scores[i],...pick(opt,'author_uid author_name budget funding_source'),
          resources_needed:(opt?.resources_needed||[]).filter(r=>typeof r==='string'),
          description:list(opt?.description,'step in_charge_uid in_charge_name')};
      }),tasks});
  }
  const latest = new Map();
  const topicIds=[...new Set(entries.map(e=>e.id))];
  for(let i=0;i<topicIds.length;i+=16) {
    await Promise.all(topicIds.slice(i,i+16).map(async id=>{
      const recent=await tx.get(db.collection('sandboxThreads').doc(id).collection('posts')
        .orderBy('timestamp','desc').limit(1));
      latest.set(id,recent);
    }));
  }
  for (const entry of entries) {
    const last=latest.get(entry.id).docs[0]?.data();
    if (last && last.timestamp > (entry.last_message_timestamp || '')) {
      entry.last_message_timestamp=last.timestamp;
      entry.last_message_text=last.removed?'[Removed]':last.text;
      entry.activity=latest.get(entry.id).docs[0].id;
      entry.last_message_sender_uid=last.uid;
      delete entry.last_message_sender_name;
    }
  }
  const grouped=[], flat=[];
  for (const doc of actions.docs) {
    const row=doc.data();
    if (Array.isArray(row.records)) grouped.push(...row.records.filter(r=>String(r.uid)===uid).map(action));
    else if (row.action_id) flat.push(action(row));
  }
  const actors=[...new Set([...grouped,...flat].flatMap(a=>a.marks.map(m=>String(m.uid))))].filter(x=>/^\d+$/.test(x));
  const overlay=await tx.get(db.collection('sandboxProfileEdits').doc(uid));
  const current=require('./profile').snapshot(self,overlay,profile);
  const today=todayIn(undefined,new Date(clock()));
  const {attributes}=require('../../functions/sandbox/profile-filter');
  current.age=attributes(current,today).age;
  const ids=[...new Set(current.socialRelations.map(row=>String(row.relative))
    .filter(id=>/^[1-9]\d{0,8}$/.test(id)))];
  const required=new Set([...actors,...ids]);
  required.delete(uid);
  const contacts=await getAll(tx,[...required].map(id=>db.collection('users').doc(id)),
    'displayName birthDate sandboxEligible');
  const peopleById=new Map([self,...contacts].map(d=>[d.id,d]));
  const names=actors.map(id=>peopleById.get(id));
  const relatives=ids.map(id=>peopleById.get(id));
  const people=new Map(relatives.filter(doc=>doc.exists && doc.get('sandboxEligible')===true)
    .map(doc=>[doc.id,attributes(doc.data(),today)]));
  for(const row of current.socialRelations){
    const person=people.get(String(row.relative));
    if(person)Object.assign(row,{name:person.displayName,age:person.age});
  }
  return {profile:current,entries,grouped,flat,
    names:Object.fromEntries(names.filter(d=>d.exists).map(d=>[d.id,d.get('displayName')]))};
}

async function detail(ctx,tx,actor,binding,data) {
  const {db,check,threads}=ctx;
  const {topicId:id,kind,after}=data;
  const round=(await tx.get(db.collection('sandboxRounds').doc(id))).data();
  const source=round?.sourceId || id;
  // Check this source's membership directly, without enumerating all the
  // profile's other publics on every message page.
  const mc=(await tx.get(db.collection('microcommunities').where('issue_id','==',source).limit(1))).docs[0];
  check(mc && String(mc.get('microcommunity_id'))===mc.id &&
    (!round || Object.hasOwn(round.weights,binding.profileId)) &&
    (id===source || id.startsWith('follow-')),'permission-denied','Not your public.');
  const members=db.collection('microcommunity_members').where('microcommunity_id','==',mc.get('microcommunity_id'));
  const own=await tx.get(members.where('user_id','in',[binding.profileId,Number(binding.profileId)]).limit(1));
  check(!own.empty,'permission-denied','Not your public.');
  let collection;
  if (kind==='public') {
    collection=members;
  } else if (kind==='seed') {
    if (source!==id) return {rows:[],next:null};
    collection=db.collection('discussions').doc(id).collection('messages');
  } else collection=db.collection('sandboxThreads').doc(id).collection('posts');
  let query=kind==='public' ? collection.orderBy(FieldPath.documentId()) :
    kind==='latest' ? collection.orderBy('timestamp','desc').orderBy(FieldPath.documentId(),'desc') :
    collection.orderBy('timestamp').orderBy(FieldPath.documentId());
  if (after) {
    const ref=kind==='public' ? db.collection('microcommunity_members').doc(after) : collection.doc(after);
    const cursor=await tx.get(ref);
    check(cursor.exists && (kind!=='public' || (await tx.get(collection.where(FieldPath.documentId(),'==',after))).size===1),
      'invalid-argument','Invalid cursor.');
    query=query.startAfter(cursor);
  }
  const page=await tx.get(query.limit(PAGE+1));
  const docs=page.docs.slice(0,PAGE);
  const next=page.size>PAGE ? docs.at(-1).id : null;
  if (kind==='public') {
    const changes=await contributionChanges(db,tx,id,round,members,docs);
    return {rows:docs.map(d=>{
      const uid=String(d.get('user_id'));
      const change=changes.get(uid);
      return {...member(d.data()),assignable:!!round?.followUp && Object.hasOwn(round.weights,uid),
        ...(change ? {contributionChange:change} : {})};
    }),next};
  }
  const overlay=kind==='seed' ? await threads.seedReactions(tx,actor,binding,id,docs)
    : await threads.summarize(tx,actor,binding,docs);
  const [disc,issue,closure]=await tx.getAll(db.collection('discussions').doc(source),
    db.collection('issues').doc(source),db.collection('sandboxThreads').doc(id));
  const writable=round ? !!round.followUp && round.phase==='chat' &&
    !isExpired(round.ends,todayIn(undefined,new Date(ctx.clock()))) :
    disc.exists && !disc.get('sandboxPreview') && activeChat(disc.data(),issue.data(),closure.exists,ctx.clock());
  const authors=[...new Set(docs.map(d=>String(d.get('uid'))).filter(x=>/^\d+$/.test(x)))];
  const people=await getAll(tx,authors.map(x=>db.collection('users').doc(x)),'displayName');
  const names=new Map(people.filter(d=>d.exists).map(d=>[d.id,d.get('displayName')]));
  return {writable,rows:docs.map((d,i)=>{
    const m=d.data(), seed=kind==='seed', prefix=seed?'seed-':'post-';
    const parent=m.parentID==null ? null : String(m.parentID);

    return {id:prefix+d.id,uid:String(m.uid),author:names.get(String(m.uid)),timestamp:m.timestamp,
      parentID:parent && (seed ? prefix+parent : parent.startsWith('seed-') ? parent : prefix+parent),
      text:m.removed ? '[Removed]' : m.text,removed:Boolean(m.removed),
      historical:seed ? (m.marks || []).map(v=>typeof v==='string'? v : pick(v,'uid reaction mark type')) : [],
      reactions:overlay[i].filter(x=>x.count).map(x=>pick(x,'type count selected canUndo'))};
  }),next};
}

function readers(ctx) {
  const moderator=require('./moderation').moderation(ctx);
  const independent=require('./independent').issues(ctx);
  return (actor,data)=>{
    const {command,leaseId,topicId,kind,after}=data;
    const {db,check,fields,matches,ID,UUID,requireAdoption,clock}=ctx;
    if(['moderationAudit','exportAudit','previewCorrection','applyCorrection'].includes(command))return moderator(actor,data);
    if(['checkMr1','createMr1','checkIndependent','createIndependent','findIndependent','joinIndependent'].includes(command))return independent(actor,data);
    if(command==='saveProfile')return require('./profile').save(ctx,actor,data,profile);
    const home=command==='dashboard';
    fields(data,home ? ['command','leaseId'] : ['command','leaseId','topicId','kind'],home ? [] : ['after']);
    check(matches(leaseId,UUID) && (home || command==='detail' && matches(topicId,ID)
      && ['public','seed','posts','latest'].includes(kind) && (after===undefined || matches(after,ID))),
    'invalid-argument','Invalid read.');
    return db.runTransaction(async tx=>{
      const {binding}=await requireAdoption(tx,actor,data);
      const result=home ? await dashboard(ctx,tx,binding.profileId,actor) : await detail(ctx,tx,actor,binding,data);
      check(binding.expiresAt>clock(),'failed-precondition','Lease expired.');
      return result;
    },{readOnly:true});
  };
}
module.exports={readers,profile,sparseRows};
