'use strict';

const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {makeSandbox,PROJECT}=require('../../functions/sandbox/operations');
const {newRound}=require('../../functions/sandbox/rounds');
const {readers}=require('./read');
assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18114');
const db=getFirestore(initializeApp({projectId:PROJECT}));
const call=makeSandbox(db,Date.now,readers);
const audit=db.collection('sandboxActivity');
const origin='http://127.0.0.1:5118';
const threadId='follow-'+'a'.repeat(64);
const taskRoundId='follow-'+'b'.repeat(64);
const reference='a'.repeat(24);
const reject=code=>({code});
const today=()=>new Date().toISOString().slice(0,10);

async function visitor(uid,moderator=false){
  const auth={uid:randomUUID(),token:{name:moderator?'Test moderator':'Local visitor '+reference,
    aud:PROJECT,iss:'https://securetoken.google.com/'+PROJECT,sandboxModerator:moderator,
    firebase:{sign_in_provider:'google.com'}}};
  const {leaseId}=await call(auth,{command:'adopt',profileId:uid});
  return (command,extra={})=>call(auth,{command,leaseId,...extra});
}
async function setup(){
  assert.equal((await db.listCollections()).length,0,'Use a fresh emulator.');
  const batch=db.batch();
  for(const uid of ['1','2','3'])batch.create(db.doc('users/'+uid),{uid:Number(uid),
    displayName:'Synthetic '+uid,sandboxEligible:true,birthDate:'1970-01-01',skills:[],features:[],socialRelations:[]});
  const seed=db.doc('discussions/seed');
  batch.create(seed,{topic:'Imported topic',participants:['1','2','3'],created_at:new Date().toISOString()});
  batch.create(seed.collection('messages').doc('old'),{uid:'1',text:'Imported text',timestamp:'2026-12-10T10:10:10.000Z',marks:[]});
  for(const id of [threadId,taskRoundId,'seed']){
    batch.create(db.doc('microcommunities/'+id),{microcommunity_id:id,issue_id:id,member_count:3});
    for(const uid of ['1','2','3'])batch.create(db.doc('microcommunity_members/'+id+'_'+uid),
      {user_id:uid,displayName:'Synthetic '+uid,microcommunity_id:id,isr_score:1});
    if(id==='seed')continue;
    const round=newRound(id,{'1':1,'2':1,'3':1},'Synthetic '+id.slice(-4),['Plan'],Date.now(),
      {author:'1',description:'Fixture issue',location:'Bilim'});
    if(id===taskRoundId)Object.assign(round,{phase:'approved',ends:null,
      result:{at:round.createdAt,winner:0,scores:[1],share:1/3,counted:1}});
    batch.create(db.doc('sandboxRounds/'+id),round);
    batch.create(db.doc('discussions/'+id),{independentSandbox:true,topic:round.title,created_at:round.createdAt});
  }
  await batch.commit();
}

async function run(){
  await setup();
  const a=await visitor('1'),b=await visitor('2'),m=await visitor('3',true);
  const filter={from:today(),to:today(),kind:'',profile:'',visitor:''};
  const exported=()=>m('exportAudit',{filter});
  const preview=id=>m('previewCorrection',{id});
  const apply=(id,detail,operationId=randomUUID())=>m('applyCorrection',{id,preview:detail.preview,
    reason:'Synthetic review reason',operationId});
  const correct=async id=>apply(id,await preview(id));
  const seedRef=db.doc('discussions/seed/messages/old');
  const seedBefore=(await seedRef.get()).data();
  const frozenRef=db.doc('sandboxRounds/'+taskRoundId);
  const frozen=(await frozenRef.get()).data();
  const post=(v,text,parentID)=>v('post',{topicId:threadId,operationId:randomUUID(),text,...(parentID?{parentID}:{})});
  const root=await post(a,'Visitor evidence private');
  const reply=await post(b,'Surviving reply',root.id);
  await assert.rejects(a('moderationAudit',{filter}),reject('permission-denied'));
  await assert.rejects(a('exportAudit',{filter}),reject('permission-denied'));
  await assert.rejects(a('previewCorrection',{id:root.id}),reject('permission-denied'));
  const hide=await preview(root.id);
  assert.equal(hide.action,'hide');
  assert.equal(hide.content,'Visitor evidence private');
  const op=randomUUID();
  assert.equal((await apply(root.id,hide,op)).status,'hidden');
  assert.equal((await apply(root.id,hide,op)).status,'hidden');
  await assert.rejects(apply(root.id,hide),reject('aborted'));
  const posts=db.collection('sandboxThreads').doc(threadId).collection('posts');
  assert.equal((await posts.doc(root.id).get()).get('text'),'');
  assert.equal((await posts.doc(reply.id).get()).get('text'),'Surviving reply');
  assert.equal((await correct(root.id)).status,'restored');
  assert.equal((await posts.doc(root.id).get()).get('text'),'Visitor evidence private');
  const seedReaction=await a('react',{topicId:'seed',operationId:randomUUID(),messageId:'seed-old',type:'good',add:true});
  assert.equal((await correct(seedReaction.id)).status,'hidden');
  const seedRestoration=await preview(seedReaction.id);
  await a('react',{topicId:'seed',operationId:randomUUID(),messageId:'seed-old',type:'good',add:true});
  await assert.rejects(apply(seedReaction.id,seedRestoration),reject('aborted'));
  assert.equal((await preview(seedReaction.id)).action,null);
  assert.deepEqual((await seedRef.get()).data(),seedBefore);

  async function edit(v,text){
    const {profile}=await v('dashboard');
    await v('saveProfile',{group:'values',values:{values_description:text},
      revision:profile.edit.revision,source:profile.edit.source,operationId:randomUUID()});
    const docs=await audit.where('kind','==','profile.save').get();
    return docs.docs.find(doc=>doc.get('values.values_description')===text).id;
  }
  const first=await edit(a,'Earlier draft');
  const oldPreview=await preview(first);
  await a('release');
  const later=await visitor('1');
  const second=await edit(later,'Later visitor draft');
  await assert.rejects(apply(first,oldPreview),reject('aborted'));
  assert.equal((await later('dashboard')).profile.values_description,'Later visitor draft');
  assert.equal((await correct(second)).status,'reverted');
  assert.equal((await later('dashboard')).profile.values_description,'Earlier draft');
  await later('release');
  const original=await visitor('1');
  const {taskId}=await original('addTask',{topicId:taskRoundId,operationId:randomUUID(),step:'Deliver the sign',assignee:'1',deadline:null});
  await original('completeTask',{topicId:taskRoundId,taskId,revision:0,operationId:randomUUID(),results:'Installed sign'});
  const evidence=await m('contributionEvidence',{topicId:taskRoundId,taskId});
  await m('reviewContribution',{topicId:taskRoundId,taskId,sourceHash:evidence.sourceHash,operationId:randomUUID(),
    evidence:'Offline reviewer fixture private evidence',effects:[{item:'1.1.1.a',score:40,reason:'Observation'}],
    operands:{time_hours:1,experience_normal:1,experience_person:1,experience_min:1,result:1}});
  const assessment=(await audit.where('kind','==','contribution.review').get()).docs[0];
  const review=assessment.get('review');
  const pinned=db.doc('sandboxContributionSnapshots/pinned-sample');
  await pinned.create({reviews:[review]});
  await original('editTask',{topicId:taskRoundId,taskId,operationId:randomUUID(),revision:1,
    change:{action:'comment',subtaskId:null,parentId:null,text:'Task comment private'}});
  const comment=(await audit.where('kind','==','task.comment').get()).docs[0];
  const parentId=comment.get('commentId');
  await b('editTask',{topicId:taskRoundId,taskId,operationId:randomUUID(),revision:2,
    change:{action:'comment',subtaskId:null,parentId,text:'Durable task reply'}});
  const task=frozenRef.collection('tasks').doc(taskId);
  assert.equal((await correct(comment.id)).status,'hidden');
  assert.deepEqual((await task.get()).get('comments').map(row=>row.text),['[Removed]','Durable task reply']);
  assert.equal((await correct(comment.id)).status,'restored');
  assert.deepEqual((await task.get()).get('comments').map(row=>row.text),['Task comment private','Durable task reply']);
  const complete=(await audit.where('kind','==','task.completeTask').get()).docs[0].id;
  const dependencies=await preview(complete);
  assert(dependencies.frozen);
  assert(dependencies.dependencies.includes('Task comments · 2'));
  assert.equal(dependencies.action,null);
  assert.equal((await correct(assessment.id)).status,'withdrawn');
  assert((await db.doc('sandboxContributionReviews/'+review.id).get()).get('withdrawnAt'));
  assert.deepEqual((await pinned.get()).get('reviews'),[review]);
  assert.deepEqual((await frozenRef.get()).data(),frozen);

  const day='2026-12-14';
  const sampleStamp=day+'T12:00:00.000Z';
  const batch=db.batch();
  for(let i=1;i<=30;i++)batch.create(audit.doc(i.toString(16).padStart(64,'0')),
    {kind:'task.completeTask',timestamp:sampleStamp,profileId:'2',topicId:taskRoundId,
      accountUid:'private-account',displayName:'Local visitor '+reference,taskId,notes:'private text'});
  batch.create(audit.doc('e'.repeat(64)),{kind:'thread.post',profileId:'2',timestamp:day+'T23:59:59.999Z'});
  batch.create(audit.doc('f'.repeat(64)),{kind:'task.completeTask',profileId:'2',timestamp:'2026-12-15T00:00:00.000Z',
    displayName:'Local visitor '+reference});
  await batch.commit();
  const same={from:day,to:day,kind:'task',visitor:reference,profile:'2'};
  const page=await m('moderationAudit',{filter:same});
  const last=await m('moderationAudit',{filter:same,after:page.next});
  assert.equal(page.entries.length,25);assert.equal(last.entries.length,5);
  assert.equal(new Set([...page.entries,...last.entries].map(x=>x.id)).size,30);
  assert.equal((await m('exportAudit',{filter:same})).report.entries.length,30);
  assert.equal((await m('exportAudit',{filter:{...same,kind:'',visitor:''}})).report.entries.length,31);
  const serialized=JSON.stringify((await exported()).report);
  assert(!/accountUid|displayName|reason|effects|operand|text|private|Installed sign/.test(serialized));
  await assert.rejects(m('exportAudit',{filter:{...filter,from:'2026-02-30'}}),reject('invalid-argument'));
  await original('release');await b('release');await m('release');
  console.log('Moderator authorization, date boundaries, stable pages, redaction, reversible content, stale profile edits, assessment withdrawal and frozen outcome passed.');
  return {same};
}

async function browser({same}){
  const {server}=require('./server');
  const {chromium}=require('playwright');
  const site=server(db,()=>true).listen(5118,'127.0.0.1');
  const engine=await chromium.launch({executablePath:process.env.STAGE_CHROME});
  try{
    const page=await engine.newPage({acceptDownloads:true});
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await page.goto(origin);
    await page.click('#signin');await page.selectOption('#profiles','3');await page.click('#adopt');
    const frame=page.frameLocator('#reader');
    await frame.locator('#menu-button').click();
    await frame.getByText('Moderation',{exact:true}).click();
    await frame.getByLabel('UTC from').fill(same.from);
    await frame.getByLabel('UTC through').fill(same.to);
    await frame.getByLabel('Profile ID').fill(same.profile);
    await frame.getByLabel('Visitor reference').fill(same.visitor);
    await frame.getByLabel('Action type').selectOption('task');
    await frame.getByRole('button',{name:'Find activity'}).click();
    await frame.locator('dialog article').nth(24).waitFor();
    assert.equal(await frame.locator('dialog article').count(),25);
    const [file]=await Promise.all([page.waitForEvent('download'),
      frame.getByRole('button',{name:'Export filtered activity'}).click()]);
    const report=JSON.parse(await require('node:fs/promises').readFile(await file.path(),'utf8'));
    assert.equal(report.entries.length,30);
    assert(!JSON.stringify(report).includes('private'));
    console.log('Original moderator dialog filtered and downloaded a bounded redacted JSON export.');
  }finally{await engine.close();site.close();}
}

run().then(browser).catch(e=>{console.error(e.stack);process.exitCode=1;}).finally(()=>db.terminate());
