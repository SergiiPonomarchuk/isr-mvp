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
async function run(){
  const source=db.collection('discussions').doc('stage4-public');
  const before=await source.get();
  assert(before.exists,'Run governance-checks.js first');
  const site=server(db).listen(5098,'127.0.0.1');
  const browser=await chromium.launch({executablePath:process.env.STAGE_CHROME});
  const page=await browser.newPage({viewport:{width:1366,height:890}});
  const errors=[];
  const f=page.frameLocator('#reader');
  const get=s=>f.locator('#section-modal-body '+s);
  const press=name=>f.getByRole('button',{name,exact:true}).click();
  const shot=async name=>{
    if(process.env.STAGE_SHOTS)await page.screenshot({path:process.env.STAGE_SHOTS+'/'+name+'.png'});
  };
  page.setDefaultTimeout(7000);
  page.on('pageerror',e=>errors.push(e.message.slice(0,110)));
  await page.route('**/*',route=>{
    if(new URL(route.request().url()).origin!==origin){errors.push('outside request');return route.abort();}
    return route.continue();
  });
  try{
    await page.goto(origin);
    await page.click('#signin');
    await page.selectOption('#profiles','1016');
    await page.click('#adopt');
    // Seeded sandbox rounds share IDs with archival records. The original
    // issue must stay unchanged when a ballot updates its overlay.
    await f.locator('.dash-card[data-section=voting]').click();
    const existing=get('[data-topic-id]').first();
    const originalId=await existing.getAttribute('data-topic-id');
    const archive=db.collection('issues').doc(originalId);
    const old=await archive.get();
    assert(old.exists);
    await existing.click();
    await get('input[name=voting-option]').first().check();
    await press('Vote');
    await f.locator('dialog[open]').getByRole('button',{name:'Confirm'}).click();
    await get('#decision-panel').filter({hasText:'profile’s vote'}).waitFor();
    assert.equal((await db.collection('sandboxRounds').doc(originalId).get()).get('ballots')['1016'],0);
    assert(old.updateTime.isEqual((await archive.get()).updateTime));
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await f.locator('.dash-card[data-section=chat]').click();
    await get('#chat-new-topic-btn').click();
    await press('Create follow-up');
    await f.locator('#follow-source').selectOption('stage4-public');
    const title='Lighting review '+randomUUID().slice(0,6);
    await f.locator('#follow-title').fill(title);
    await f.locator('#follow-description').fill('Improve visibility near the path.');
    await press('Create discussion');
    await get('#round-support:disabled').waitFor();
    const id=await f.locator('#section-modal-body').getAttribute('data-active-topic-id');
    const round=db.collection('sandboxRounds').doc(id);
    assert.equal((await round.get()).get('title'),title);
    await get('#propose-option-btn').click();
    for(const [field,value] of Object.entries({title:'Light the path',budget:'100',funding:'Parks & roads',resource:'Lamp & bracket'}))
      await f.locator('#proposal-'+field+'-input').fill(value);
    await f.locator('#add-resource-btn').click();
    await f.locator('#step-desc-input').fill('Check the wiring');
    await f.locator('#step-leader-select').selectOption('8418');
    await f.locator('#add-step-btn').click();
    await f.locator('#proposal-submit-btn').click();
    const support=get('#round-support');
    await get('#round-support:enabled').waitFor();
    assert.match(await f.locator('#section-modal-body').innerText(),/Lamp & bracket/);
    await shot('proposal');
    await support.click();
    const decision=name=>f.locator('dialog[open]').getByRole('button',{name,exact:true}).click();
    await decision('Cancel');
    assert.equal((await round.get()).get('revision'),1);
    await support.click();
    await decision('Confirm');
    const radio=get('input[name=voting-option]');
    await radio.check();
    await press('Vote');
    await decision('Cancel');
    assert.deepEqual((await round.get()).get('ballots'),{});
    await press('Vote');
    await decision('Confirm');
    await get('#decision-panel').filter({hasText:'ISR turnout 30.0%'}).waitFor();
    await shot('ballot');
    assert.equal(await radio.isChecked(),true);
    await support.click();
    await decision('Confirm');
    await get('#decision-panel').filter({hasText:'Frozen winner'}).waitFor();
    await get('.task-item-card[data-revision="0"]').waitFor();
    await shot('result');
    const end=(await round.get()).data();
    assert.equal(end.phase,'approved');
    assert.equal(end.result.winner,0);
    assert(before.updateTime.isEqual((await source.get()).updateTime));
    assert.deepEqual(errors,[]);
    console.log('Original form, proposal, cancellation, 30% start, vote and freeze passed.');
  }catch(e){
    await shot('failure');
    console.error(errors,await f.locator('#decision-note').allTextContents(),await get('#decision-panel').allTextContents());
    throw e;
  }finally{
    await browser.close();
    site.close();
    const l=await db.collection('sandboxProfileLeases').doc('1016').get();
    if(l.exists && l.get('uid').startsWith('stage6b-mr1-')){
      await db.collection('sandboxAdoptions').doc(l.get('uid')).delete();
      await l.ref.delete();
    }
  }
}
run().catch(e=>{console.error(e.stack.slice(0,650));process.exitCode=1;});
