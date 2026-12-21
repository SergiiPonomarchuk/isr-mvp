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
const origin='http://127.0.0.1:5098';
// Repeatable exercise with a dedicated public from governance-checks.js.
const {newRound}=require('../../functions/sandbox/rounds');
const {createWinningTasks}=require('../../functions/sandbox/task-tree');
const errors=[];
async function fixture(plan){
  const ref=db.collection('sandboxRounds').doc('follow-'+randomUUID());
  const state=newRound('stage4-public',{'1016':3,'8418':3,'1':4},'Ramp '+ref.id.slice(-6),
    ['Entrance'],Date.now(),{author:'1016',description:'Check the path.',location:'Bilim'});
  const at=state.createdAt;
  Object.assign(state,{phase:'approved',ends:null,ballots:{'1016':0},result:{at,winner:0,scores:[3],share:.3,counted:1}});
  if(plan)state.proposals={0:{author_uid:'1016',author_name:'Proposer',budget:'100',funding_source:'City',
    resources_needed:[],description:[{step:'Check the slope',in_charge_uid:'1016',in_charge_name:'Lead'}]}};
  await db.runTransaction(async tx=>{tx.create(ref,state);createWinningTasks(tx,ref,state);});
  return ref;
}
async function start(browser,id,width){
  const page=await browser.newPage({viewport:{width,height:880}});
  page.setDefaultTimeout(8500);
  page.on('pageerror',e=>errors.push(e.message.slice(0,120)));
  await page.route('**/*',route=>{
    if(new URL(route.request().url()).origin!==origin){errors.push('External request');return route.abort();}
    return route.continue();
  });
  await page.goto(origin);
  await page.click('#signin');
  await page.selectOption('#profiles',id);
  await page.click('#adopt');
  const f=page.frameLocator('#reader');
  await f.locator('#menu-button').waitFor();
  const get=s=>f.locator('#section-modal-body '+s);
  const open=async ref=>{
    await f.locator('.dash-card[data-section=tasks]').click();
    await get('[data-topic-id="'+ref.id+'"]').click();
    await get('.task-tools').waitFor();
  };
  const card=get('.task-item-card').first();
  const rev=n=>get('.task-item-card[data-revision="'+n+'"]').waitFor();
  const shot=async name=>{
    if(process.env.STAGE_SHOTS)await page.screenshot({path:process.env.STAGE_SHOTS+'/'+name+'.png'});
  };
  return {page,f,get,card,open,rev,shot,control:s=>card.locator(s),click:s=>card.locator(s).click(),
    press:name=>f.getByRole('button',{name,exact:true}).click()};
}
async function run(){
  assert((await db.collection('discussions').doc('stage4-public').get()).exists);
  const manual=await fixture(false),ref=await fixture(true);
  const before=await ref.get();
  const site=server(db).listen(5098,'127.0.0.1');
  const browser=await chromium.launch({executablePath:process.env.STAGE_CHROME});
  let a,b;
  try{
    a=await start(browser,'1016',1366);
    await a.open(manual);
    await a.get('.manual-task summary').click();
    await a.get('.manual-task input[type=text]').fill('Inspect the pavement');
    await a.get('.manual-task select').selectOption('8418');
    await a.press('Create task');
    await a.rev(0);
    assert(await a.control('.task-status-checkbox').isDisabled());
    await a.page.keyboard.press('Escape');
    await a.page.keyboard.press('Escape');
    await a.open(ref);
    await a.rev(0);
    assert.equal(await a.get('.manual-task').count(),0);
    b=await start(browser,'8418',390);
    await b.open(ref);
    await b.rev(0);
    await a.control('[type=number]').fill('45');
    await a.control('[placeholder="Progress note"]').fill('First survey complete');
    await a.press('Save progress');
    await a.rev(1);
    await b.rev(1);
    await a.click('.task-breakdown-toggle-btn');
    await a.control('.task-new-subtask-input').fill('Measure <width> & slope');
    await a.control('.task-new-subtask-responsible').selectOption('8418');
    await a.control('.task-new-subtask-deadline').fill('21.01.2027');
    await a.click('.task-add-subtask-btn');
    await b.rev(2);
    assert.match(await b.card.innerText(),/Measure <width> & slope/);
    await a.control('[placeholder="Progress note"]').fill('Preserve my draft');
    await b.click('.subtask-status-checkbox');
    await b.rev(3);
    await a.get('.task-tools p').filter({hasText:'Tasks changed'}).waitFor();
    assert.equal(await a.control('[placeholder="Progress note"]').inputValue(),'Preserve my draft');
    await a.press('Refresh tasks');
    await a.press('Confirm');
    await a.rev(3);
    await b.click('.subtask-results-btn');
    await b.control('.subtask-results-input').fill('Accessible');
    await b.click('.subtask-save-results-btn');
    await b.rev(4);
    await b.click('.subtask-comment-input-toggle-btn');
    await b.control('.subtask-new-comment-input').fill('Ready for review');
    await b.click('.subtask-add-comment-btn');
    await a.rev(5);
    await a.click('.subtask-comment-input-toggle-btn');
    await a.click('.task-comment-reply-toggle-btn');
    await a.control('.task-reply-input').fill('Thanks');
    await a.click('.task-submit-reply-btn');
    await a.rev(6);
    await a.control('.task-comment-card .react-toggle-btn').first().click();
    await a.control('.task-comment-card [data-reaction=good]').first().click();
    await a.rev(7);
    await a.card.scrollIntoViewIfNeeded();
    await a.shot('steps');
    await a.control('.task-progress select').selectOption('8418');
    await a.press('Transfer');
    await a.press('Confirm');
    await b.rev(8);
    await a.rev(8);
    assert(await a.control('.task-status-checkbox').isDisabled());
    await b.click('.task-status-checkbox');
    await b.rev(9);
    await b.click('.task-results-btn');
    await b.control('.task-results-input').fill('Verified on site');
    await b.click('.task-save-results-btn');
    await b.rev(10);
    await b.card.scrollIntoViewIfNeeded();
    await b.shot('complete');
    await b.click('.task-status-checkbox');
    await b.rev(11);
    assert.equal(await b.control('[placeholder="Progress note"]').inputValue(),'Verified on site');
    await b.click('.task-cancel-btn');
    await b.press('Confirm');
    await b.rev(12);
    await b.click('.task-restore-btn');
    await b.rev(13);
    await b.click('.task-comment-input-toggle-btn');
    await b.control('.task-new-comment-input').fill('Final note');
    await b.click('.task-add-comment-btn');
    await b.rev(14);
    await b.click('.task-status-checkbox');
    await a.rev(15);
    assert.match(await a.get('.task-tools').innerText(),/1 of 1 tasks complete/);
    assert(before.updateTime.isEqual((await ref.get()).updateTime));
    assert.deepEqual(errors,[]);
    console.log('Desktop and mobile To Do, manual creation, assignment, two visitors, automatic refresh, cancellation, restoration, results, replies, marks, completion and reopen passed.');
  }catch(e){
    for(const [i,v] of [a,b].entries())if(v){
      await v.shot('tasks-failure-'+i);
      console.log(await v.get('.task-tools p').allTextContents(),await v.get('.task-item-card').evaluateAll(cards=>cards.map(c=>c.dataset.revision)));
    }
    console.error(errors);
    throw e;
  }finally{
    await browser.close();
    site.close();
    for(const id of ['1016','8418']){
      const l=await db.collection('sandboxProfileLeases').doc(id).get();
      if(l.exists&&l.get('uid').startsWith('stage6b-mr1-')){
        await db.collection('sandboxAdoptions').doc(l.get('uid')).delete();
        await l.ref.delete();
      }
    }
  }
}
run().catch(e=>{console.error(e.stack.slice(0,770));process.exitCode=1;});
