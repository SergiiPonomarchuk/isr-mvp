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
const origin='http://127.0.0.1:5088';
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
      sandboxEligible:true,geography,features:['Wetland boardwalk']});
    else writer.update(ref,{geography});
  }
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
  const site=server(db).listen(5088,'127.0.0.1');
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
    await get('.topic-form-textarea').fill('Test a new handrail.');
    await get('#create-check-btn').click();
    await get('#create-submit-btn:enabled').waitFor();
    await get('.topic-form-textarea').fill('Test two handrails.');
    assert(await get('#create-submit-btn').isDisabled());
    await get('#create-check-btn').click();
    await get('#create-submit-btn').click();
    await get('.topic-detail-title').filter({hasText:name}).waitFor();
    await get('.topic-send-btn:enabled').waitFor();
    assert.deepEqual(errors,[]);
    const peer=await browser.newPage();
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
    console.log('Original Check, Create, Join, draft invalidation and discussion handoff passed in Chrome.');
  }finally{
    await browser.close();site.close();
    for(const id of ['1016','8418']){
    const lease=await db.doc('sandboxProfileLeases/'+id).get();
    if(lease.exists&&lease.get('uid').startsWith('stage6b-')){
      await db.doc('sandboxAdoptions/'+lease.get('uid')).delete();
      await lease.ref.delete();
    }
    }
  }
}
run().catch(e=>{console.error(e.code,e.stack.slice(0,800));process.exitCode=1;});
