'use strict';
// After sample.js on a disposable copy only. No production or persistent database writes.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {chromium}=require('playwright');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {PROJECT}=require('../../functions/sandbox/operations');
const {server}=require('./server');
assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18089');
const db=getFirestore(initializeApp({projectId:PROJECT}));
const origin='http://127.0.0.1:5118';
const {makeSandbox}=require('../../functions/sandbox/operations');
const {readers}=require('./read');
const call=makeSandbox(db,Date.now,readers);
const testUsers=Array.from({length:25},(_,i)=>String(100001+i));
const error=code=>({code});
const text={title:'Marsh boardwalk '+randomUUID().slice(0,8),description:'Wetland boardwalk erosion',
  context:'Safer access for walking',city:'Bilim'};
async function client(uid){
  const auth={uid:randomUUID(),token:{name:'Fixture visitor',aud:PROJECT,iss:'https://securetoken.google.com/'+PROJECT,
    firebase:{sign_in_provider:'google.com'}}};
  const {leaseId}=await call(auth,{command:'adopt',profileId:uid});
  return (command,data={})=>call(auth,{command,leaseId,...data});
}
async function fixture(){
  const writer=db.batch();
  for(const uid of [...testUsers,'1016','8418']){
    const ref=db.doc('users/'+uid);
    const geography=[{type:'home',geo:uid==='8418'?[47.60,7.618]:[47.594,7.614]}];
    if(testUsers.includes(uid))writer.set(ref,{uid:Number(uid),displayName:'Match fixture '+uid,
      sandboxEligible:true,geography,features:['Wetland boardwalk'],birthDate:'1970-01-01',skills:[],socialRelations:[]});
    else writer.update(ref,{geography,socialRelations:[]});
  }
  writer.update(db.doc('users/1'),{socialRelations:[]});
  await writer.commit();
}
async function run(){
  await fixture();
  const [a,b]=await Promise.all([client('1016'),client('8418')]);
  let id;
  try{
    const check=await a('checkIndependent',text);
    assert.equal(check.rows.length,24);
    assert(!check.rows.some(row=>row.uid==='8418'));
    const args={...text,draftId:check.draftId,reviewed:true};
    await assert.rejects(b('createIndependent',args),error('permission-denied'));
    await assert.rejects(a('createIndependent',{...args,city:'Andim'}),error('aborted'));
    id=(await a('createIndependent',args)).topicId;
    assert.equal((await a('createIndependent',args)).topicId,id);
    assert((await a('checkIndependent',text)).duplicate);
    await assert.rejects(b('detail',{topicId:id,kind:'posts'}),error('permission-denied'));
    const search=await b('findIndependent',{term:text.title});
    assert(search.rows[0].mayJoin);
    const join={topicId:id,operationId:randomUUID()};
    await b('joinIndependent',join);
    await b('joinIndependent',join);
    const v=(await b('dashboard')).entries.filter(e=>e.id===id);
    assert.equal(v.length,1);
    assert.equal(v[0].members,25);
    assert.equal(v[0].origin,'sandbox');
    assert.equal((await b('detail',{topicId:id,kind:'public'})).rows.length,25);
    await b('post',{topicId:id,operationId:randomUUID(),text:'Test discussion'});
    await a('propose',{topicId:id,operationId:randomUUID(),revision:1,label:'Test option'});
    await a('support',{topicId:id,operationId:randomUUID(),revision:2,confirm:false});
    const state=(await db.doc('sandboxRounds/'+id).get()).data();
    assert(state.joinClosed);
    const excluded=testUsers.find(uid=>!state.members.includes(uid));
    const c=await client(excluded);
    try{
      await assert.rejects(c('joinIndependent',{topicId:id,operationId:randomUUID()}),error('failed-precondition'));
    }finally{await c('release');}
    console.log('Issue draft ownership, edit invalidation, replay, duplicates, join, threaded discussion and fixed public passed.');
  }finally{await a('release');await b('release');}
  const actor=await client('1016');
  const outsider=await client('8418');
  try{
    const cases=[{...text,title:'Footbridge rail '+randomUUID().slice(0,6)},
      {...text,city:'Andim',title:'Library entrance '+randomUUID().slice(0,6)}];
    await db.doc('users/1016').update({geography:[{type:'home',geo:[47.594,7.614]},
      {type:'work',geo:[47.5,7.5]}],socialRelations:[{type:'cousin',relative:'100025'}]});
    await db.doc('users/100025').update({geography:[],features:[]});
    await db.doc('users/1').update({geography:[],skills:[],post:[],features:[]});
    await db.doc('users/8418').update({geography:[],skills:[],post:[],features:[]});
    for(const input of cases){
      const pre=await actor('checkMr1',input);
      assert.equal(pre.version,'sandbox-local-text-1',pre.unavailable);
      assert.equal(pre.cohortCounts.relative,1);
      assert(!pre.rows.some(m=>m.uid==='8418'));
      const payload={...input,draftId:pre.draftId,reviewed:true};
      await assert.rejects(outsider('createMr1',payload),error('permission-denied'));
      await assert.rejects(actor('createMr1',{...payload,context:'changed'}),error('aborted'));
      const original=await db.doc('users/100025').get();
      await db.doc('users/100025').update({features:['Changed input']});
      await assert.rejects(actor('createMr1',payload),error('aborted'));
      await db.doc('users/100025').update({features:original.get('features')});
      const result=await actor('createMr1',payload);
      assert(result.isMember);
      const topicId=result.topicId;
      assert.equal((await actor('createMr1',payload)).topicId,topicId);
      assert((await actor('checkMr1',input)).duplicate);
      const round=db.doc('sandboxRounds/'+topicId);
      const issue=db.doc('issues/'+topicId);
      const vector=db.doc('issue_vectors/'+topicId);
      assert.equal((await vector.get()).get('model'),'sandbox-local-text-1');
      assert.equal((await issue.get()).get('mr1_model.embedding_space'),'sandbox-local-text-1');
      assert.equal((await round.get()).get('members').length,pre.memberCount);
      const before=(await round.get()).get('weights');
      assert((await outsider('findIndependent',{term:input.title})).rows[0].mayJoin);
      assert.equal((await outsider('joinMr1',{topicId})).members_count,pre.memberCount+1);
      const member=(await db.doc('microcommunity_members/'+topicId+'_8418').get()).data();
      assert.equal(member.relevance_score,0);
      assert.equal(member.membership_source,'explicit_join');
      const after=(await round.get()).get('weights');
      assert.notDeepEqual(after,before);
      assert.deepEqual((await issue.get()).get('isr_scores'),after);
      assert.equal((await outsider('joinMr1',{topicId})).already_member,true);
      const newcomer=await client('1');
      try{
        await actor('propose',{topicId,operationId:randomUUID(),revision:1,label:'Repair'});
        const support={topicId,operationId:randomUUID(),revision:2,confirm:false};
        const check=await actor('support',support);
        if(check.confirm)await actor('support',{...support,confirm:true});
        assert((await round.get()).get('joinClosed'));
        await assert.rejects(newcomer('joinMr1',{topicId}),error('failed-precondition'));
        assert.deepEqual((await round.get()).get('weights'),after);
      }finally{await newcomer('release');}
      console.log(input.city+' MR1 Check, publish, zero-relevance Join, atomic weights, cutoff and replay passed.');
    }
  }finally{await actor('release');await outsider('release');}
  const site=server(db).listen(5118,'127.0.0.1');
  const browser=await chromium.launch({executablePath:process.env.STAGE_CHROME});
  try{
    const page=await browser.newPage();
    page.setDefaultTimeout(10000);
    const errors=[];

    await page.route('**/*',r=>{
      if(new URL(r.request().url()).origin===origin)return r.continue();
      errors.push('outside request');return r.abort();
    });
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin);
    await page.click('#signin');
    await page.fill('#search','1016');
    await page.selectOption('#profiles','1016');
    await page.click('#adopt');
    const f=page.frameLocator('#reader');
    const get=s=>f.locator('#section-modal-body '+s);
    await f.locator('.dash-card[data-section=chat]').click();
    await get('#chat-new-topic-btn').click();
    const name='Pier access '+randomUUID().slice(0,8);
    await get('.topic-new-title-input').fill(name);
    const description=get('[placeholder="Describe the issue"]');
    const context=f.getByLabel('Additional context',{exact:true});
    for(const width of [390,1366]){
      await page.setViewportSize({width,height:900});
      const box=await context.boundingBox();
      const label=await get('label[for=sandbox-issue-context]').boundingBox();
      const reference=await description.boundingBox();
      assert(box.y>=label.y+label.height);
      assert(Math.abs(box.x-reference.x)<1 && Math.abs(box.width-reference.width)<1);
    }
    await description.fill('Test a new handrail.');
    await get('#create-check-btn').click();
    await get('#create-submit-btn:enabled').waitFor();
    await context.fill('Steps by the pier.');
    assert(await get('#create-submit-btn').isDisabled());
    await get('#create-check-btn').click();
    await get('#create-submit-btn:enabled').waitFor();
    await description.fill('Test two handrails.');
    assert(await get('#create-submit-btn').isDisabled());
    await get('#create-check-btn').click();
    await get('#create-submit-btn').click();
    await get('.topic-detail-title').filter({hasText:name}).waitFor();
    await get('.topic-send-btn:enabled').waitFor();
    assert.deepEqual(errors,[]);
    const peer=await browser.newPage();
    await peer.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await peer.goto(origin);
    await peer.click('#signin');
    await peer.fill('#search','8418');
    await peer.selectOption('#profiles','8418');
    await peer.click('#adopt');
    const pf=peer.frameLocator('#reader');
    await pf.locator('.dash-card[data-section=chat]').click();
    await pf.locator('#section-modal-body #chat-new-topic-btn').click();
    await pf.locator('.topic-new-title-input').fill(name);
    await pf.getByRole('button',{name:'Find existing issues',exact:true}).click();
    await pf.getByRole('button',{name:'Join',exact:true}).click();
    await pf.locator('#section-modal-body .topic-detail-title').filter({hasText:name}).waitFor();
    await pf.locator('#section-modal-body .topic-send-btn:enabled').waitFor();
    console.log('Original-interface MR1 Check, Create, Join, draft invalidation and discussion handoff passed in Chrome.');
  }finally{
    await browser.close();site.close();
    for(const id of ['1016','8418']){
    const lease=await db.doc('sandboxProfileLeases/'+id).get();
    if(lease.exists&&lease.get('uid').startsWith('stage6d-')){
      await db.doc('sandboxAdoptions/'+lease.get('uid')).delete();
      await lease.ref.delete();
    }
    }
  }
}
run().catch(e=>{console.error(e.code,e.stack.slice(0,800));process.exitCode=1;});
