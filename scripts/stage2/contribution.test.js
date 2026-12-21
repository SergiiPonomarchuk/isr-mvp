'use strict';

const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {makeSandbox,PROJECT}=require('../../functions/sandbox/operations');
const {newRound}=require('../../functions/sandbox/rounds');
const {WIDTHS}=require('../../functions/contribution-items');
const {readers}=require('./read');

assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18104');
const db=getFirestore(initializeApp({projectId:PROJECT}));
const call=makeSandbox(db,Date.now,readers);
const id='follow-'+'a'.repeat(64);
const source=db.doc('sandboxRounds/'+id);
const reject=code=>({code});

async function actor(uid,moderator=false){
  const auth={uid:randomUUID(),token:{name:'Fixture visitor',aud:PROJECT,iss:'https://securetoken.google.com/'+PROJECT,
    sandboxModerator:moderator,firebase:{sign_in_provider:'google.com'}}};
  const {leaseId}=await call(auth,{command:'adopt',profileId:uid});
  return (command,fields={})=>call(auth,{command,leaseId,...fields});
}
async function fixture(){
  assert.equal((await db.listCollections()).length,0,'Use a fresh disposable emulator.');
  const values_taxonomy={version:'1.0',domains:[80,...Array(9).fill(null)],
    items:Object.fromEntries(WIDTHS.map((n,i)=>['d'+(i+1),
      Array.from({length:n},(_,j)=>i===0&&j<2?80:null)]))};
  const writer=db.batch();
  for(const uid of [1,2,3]){
    writer.create(db.doc('users/'+uid),{uid,displayName:'Fixture '+uid,birthDate:'1970-01-01',
      sandboxEligible:true,geography:uid===3?[]:[{type:'home',geo:[47.594,7.614]}],
      socialRelations:[],skills:[],features:[],values_taxonomy});
  }
  const round=newRound(id,{'1':1,'2':1},'Completed source',['Plan'],Date.now(),
    {author:'1',description:'Original completion evidence',location:'Bilim'});
  const at=round.createdAt;
  Object.assign(round,{phase:'approved',ends:null,ballots:{'1':0},result:{at,winner:0,scores:[1],share:.5,counted:1}});
  writer.create(source,round);
  writer.create(db.doc('discussions/'+id),{independentSandbox:true,topic:'Completed source',created_at:at});
  writer.create(db.doc('microcommunities/'+id),{microcommunity_id:id,issue_id:id,member_count:2});
  for(const uid of ['1','2'])writer.create(db.doc('microcommunity_members/'+id+'_'+uid),
    {microcommunity_id:id,user_id:uid,displayName:'Fixture '+uid,relevance_score:.7,expertise_score:1,isr_score:1});
  await writer.commit();
}

async function run(){
  await fixture();
  const performer=await actor('1'),moderator=await actor('2',true),outsider=await actor('3');
  const frozen=(await source.get()).data();
  const {taskId}=await performer('addTask',{topicId:id,operationId:randomUUID(),step:'Give residents the materials',
    assignee:'1',deadline:null});
  const evidenceArgs={topicId:id,taskId};
  await assert.rejects(moderator('contributionEvidence',evidenceArgs),reject('failed-precondition'));
  await performer('completeTask',{...evidenceArgs,revision:0,operationId:randomUUID(),results:'Delivered printed instructions and supplies'});
  await assert.rejects(performer('contributionEvidence',evidenceArgs),reject('permission-denied'));
  const evidence=await moderator('contributionEvidence',evidenceArgs);
  async function preview(title){
    const input={title,context:'',description:'Neighborhood access project',city:'Bilim'};
    const draft=await performer('checkMr1',input);
    return {draft,payload:{...input,draftId:draft.draftId,reviewed:true}};
  }
  const pending=await preview('Pending evidence');
  assert.equal(pending.draft.contribution,false);
  const assessment={...evidenceArgs,sourceHash:evidence.sourceHash,operationId:randomUUID(),
    effects:[{item:'1.1.1.a',score:40,reason:'Residents could act on the options described.'},
      {item:'1.1.1.b',score:40,reason:'Materials let residents decline the work.'}],
    operands:{time_hours:2,experience_normal:1,experience_person:1,experience_min:1,result:1},
    evidence:'Two hours and both agreed delivery targets confirmed for this fixture.'};
  await assert.rejects(moderator('reviewContribution',{...assessment,sourceHash:'0'.repeat(64)}),reject('aborted'));
  await assert.rejects(moderator('reviewContribution',{...assessment,effects:[{item:'30.1.1.a',score:40,reason:'No'}]}),reject('invalid-argument'));
  await assert.rejects(performer('reviewContribution',assessment),reject('permission-denied'));
  assert((await moderator('reviewContribution',assessment)).reviewed);
  assert((await moderator('reviewContribution',assessment)).reviewed);
  assert.equal((await db.collection('sandboxContributionReviews').count().get()).data().count,1);
  const {draft,payload}=await preview('Footbridge access');
  assert.equal(draft.contribution,true);
  const {topicId}=await performer('createMr1',payload);
  const future=db.doc('sandboxRounds/'+topicId);
  const assessed=(await future.get()).data();
  assert.deepEqual(assessed.weights,{'1':1,'2':.85});
  const corrected={...assessment,operationId:randomUUID(),effects:assessment.effects.map(x=>({...x,score:-40})),
    evidence:'Synthetic adverse-outcome control with the same operands.'};
  await moderator('reviewContribution',corrected);
  const negative=await preview('Library door access');
  assert.equal(negative.draft.contribution,true);
  const next=await performer('createMr1',negative.payload);
  assert.deepEqual((await db.doc('sandboxRounds/'+next.topicId).get()).get('weights'),{'1':.7,'2':.85});
  assert.deepEqual((await future.get()).data(),assessed);
  assert.deepEqual((await source.get()).data(),frozen);
  await performer('reopenTask',{...evidenceArgs,revision:1,operationId:randomUUID()});
  assert.equal((await preview('Ramp design')).draft.contribution,false);
  const incumbent=db.doc('users/2');
  const original=(await incumbent.get()).get('values_taxonomy');
  await incumbent.update({'values_taxonomy.items.d1':Array(18).fill(10)});
  await assert.rejects(outsider('joinMr1',{topicId}),reject('failed-precondition'));
  assert.deepEqual((await future.get()).data(),assessed);
  await incumbent.update({values_taxonomy:original});
  const join=await outsider('joinMr1',{topicId});
  assert.equal(join.members_count,3);
  const after=(await future.get()).data();
  assert.deepEqual(after.weights,{'1':1.33,'2':1.15,'3':.25});
  assert(Math.abs((await db.doc('microcommunity_members/'+topicId+'_1').get()).get('contribution_score')-2)<1e-12);
  assert.deepEqual((await source.get()).data(),frozen);
  await performer('propose',{topicId,operationId:randomUUID(),revision:1,label:'Plan'});
  const support={topicId,operationId:randomUUID(),revision:2,confirm:false};
  const confirmation=await performer('support',support);
  if(confirmation.confirm)await performer('support',{...support,confirm:true});
  assert((await future.get()).get('joinClosed'));
  assert.deepEqual((await future.get()).get('weights'),after.weights);
  console.log('Verified 145-item review, signed weights, reopening, pinned Join, and frozen source/result.');
  console.log(JSON.stringify({before:draft.rows.map(x=>[x.uid,x.weight]),afterJoin:after.weights}));
  await performer('completeTask',{...evidenceArgs,revision:2,operationId:randomUUID(),results:'Delivered verified guidance'});
  await performer('release');await moderator('release');await outsider('release');
  const {server}=require('./server');
  const {chromium}=require('playwright');
  const origin='http://127.0.0.1:5108';
  const site=server(db,()=>true).listen(5108,'127.0.0.1');
  const browser=await chromium.launch({executablePath:process.env.STAGE_CHROME});
  try{
    const page=await browser.newPage();
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await page.goto(origin);
    await page.click('#signin');
    await page.selectOption('#profiles','2');
    await page.click('#adopt');
    const f=page.frameLocator('#reader');
    await f.locator('.dash-card[data-section=tasks]').click();
    await f.locator('#section-modal-body [data-topic-id="'+id+'"]').click();
    await f.getByRole('button',{name:'Review Contribution',exact:true}).click();
    const box=f.locator('.contribution-dialog');
    await box.getByPlaceholder('Observed outcome, affected people and basis for the measurements').fill('Fixture supporting action.');
    for(let i=0;i<5;i++)await box.locator('input').nth(i).fill('1');
    await box.getByRole('button',{name:'Add effect',exact:true}).click();
    assert.equal(await box.getByLabel('Taxonomy item').locator('option').count(),146);
    await box.getByLabel('Taxonomy item').selectOption('1.1.1.a');
    await box.getByLabel('Signed effect').selectOption('40');
    await box.getByPlaceholder('How the observed action supports this item and score').fill('Clearly documented option available.');
    await box.getByRole('button',{name:'Approve assessment',exact:true}).click();
    await f.getByText('Assessment approved for future publics.',{exact:true}).waitFor();
    console.log('Moderator used the original task board to approve a reviewed item in Chrome.');
  }finally{await browser.close();site.close();}
}
run().catch(e=>{console.error(e.stack);process.exitCode=1;}).finally(()=>db.terminate());
