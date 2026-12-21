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
  const site=server(db).listen(5098,'127.0.0.1');
  const browser=await chromium.launch({executablePath:process.env.STAGE_CHROME});
  const page=await browser.newPage();
  page.setDefaultTimeout(8500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message.slice(0,90)));
  await page.route('**/*',r=>{
    if(new URL(r.request().url()).origin===origin)return r.continue();
    errors.push('outside request');return r.abort();
  });
  const user=db.doc('users/1016'),before=await user.get();
  const f=page.frameLocator('#reader');
  const get=s=>f.locator('#section-modal-body '+s);
  const press=name=>f.getByRole('button',{name,exact:true}).click();
  const open=async name=>{
    await f.locator('#menu-button').click();
    await f.locator('#menu [data-section='+name+']').click();
  };
  try{
    await page.goto(origin);
    await page.click('#signin');
    await page.selectOption('#profiles','1016');
    await page.click('#adopt');
    await open('profile');
    await get('button[data-decision]').first().click();
    await f.locator('dialog [name=nationality]').fill('Bilim');
    await f.locator('dialog').getByRole('button',{name:'Save',exact:true}).click();
    await f.locator('dialog[open]').waitFor({state:'hidden'});
    await get('li').filter({hasText:'Nationality: Bilim'}).waitFor();
    await press('Restore imported demographics');
    await press('Confirm');
    await f.getByRole('button',{name:'Restore imported demographics'}).waitFor({state:'hidden'});
    await get('li').filter({hasText:'Nationality: Bilim'}).waitFor({state:'hidden'});
    await get('button[data-decision]').first().waitFor();
    await f.locator('#modal-close-btn').click();
    await open('values');
    await get('#values-edit-btn').click();
    await get('#values-textarea').fill('Test <em>only</em> & care');
    await get('#values-cancel-btn').click();
    await get('#values-edit-btn').click();
    assert.notEqual(await get('#values-textarea').inputValue(),'Test <em>only</em> & care');
    await get('#values-textarea').fill('Test <em>only</em> & care');
    await get('#values-save-btn').click();
    await press('Restore imported values');
    await press('Confirm');
    await get('#values-view-mode').filter({hasText:'No automatic vectorization'}).waitFor();
    const saved=await db.doc('sandboxProfileEdits/1016').get();
    assert.deepEqual(saved.get('sections'),{});
    assert(before.updateTime.isEqual((await user.get()).updateTime));
    assert.deepEqual(errors,[]);
    console.log('Profile and Values edits, cancellation, restore, unchanged imported user and isolation passed.');
  }catch(e){
    console.log(await f.locator('#section-modal-title').textContent(),errors,await get('#decision-note').allTextContents(),await get('[data-decision]').count());
    throw e;
  }finally{
    await browser.close();
    site.close();
    const lease=await db.doc('sandboxProfileLeases/1016').get();
    if(lease.exists&&lease.get('uid').startsWith('stage6b-mr1-')){
      await db.collection('sandboxAdoptions').doc(lease.get('uid')).delete();
      await lease.ref.delete();
    }
  }
}
run().catch(e=>{console.error(e.stack.slice(0,830));process.exitCode=1;});
