'use strict';
// After sample.js on a disposable copy only. No production or persistent database writes.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {chromium}=require('playwright');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {PROJECT,makeSandbox}=require('../../functions/sandbox/operations');
const {readers}=require('./read');
const {server}=require('./server');
assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18089');
const db=getFirestore(initializeApp({projectId:PROJECT}));
const origin='http://127.0.0.1:5118';
const topic='188';
const history=db.collection('discussions').doc(topic);
const thread=db.collection('sandboxThreads').doc(topic);
const count={rows:0,requests:0};
// Count transaction result documents, including missing point lookups. These are not billing units.
const measured=new Proxy(db,{get(target,key){
  if(key!=='runTransaction')return Reflect.get(target,key);
  return (fn,opts)=>db.runTransaction(tx=>fn(new Proxy(tx,{get(t,k){
    if(!['get','getAll'].includes(k))return Reflect.get(t,k);
    return async(...args)=>{
      const r=await t[k](...args);
      count.rows+=Array.isArray(r)?r.length:r.size??1;
      return r;
    };
  }})),opts);
}});
async function original(){
  const docs=[await history.get(),...(await history.collection('messages').orderBy('timestamp').get()).docs];
  return docs.map(doc=>[doc.ref.path,doc.updateTime.toMillis(),doc.data()]);
}
const errors=[];
async function visitor(browser,id,width){
  const page=await browser.newPage({viewport:{width,height:890}});
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message.slice(0,75)));
  await page.route('**/*',route=>{
    const req=route.request();
    if(new URL(req.url()).origin!==origin){errors.push('outside request');return route.abort();}
    if(req.method()==='POST')count.requests++;
    return route.continue();
  });
  await page.goto(origin);
  await page.click('#signin');
  await page.selectOption('#profiles',id);
  await page.click('#adopt');
  const f=page.frameLocator('#reader');
  const get=selector=>f.locator('#section-modal-body '+selector);
  const btn=name=>f.getByRole('button',{name,exact:true});
  const menu=async name=>{
    await f.locator('#menu-button').click();
    await f.getByText(name,{exact:true}).click();
  };
  const open=async()=>{
    await f.locator('.dash-card[data-section=chat]').click();
    await get('[data-topic-id="'+topic+'"]').click();
    await get('[data-chat-compose].topic-send-btn:enabled').waitFor();
  };
  return {page,f,btn,get,menu,open,input:get('.topic-input-row input'),send:get('.topic-send-btn'),
    card:text=>get('.topic-message-card').filter({hasText:text})};
}
async function run(){
  const before=await original();
  assert.equal(before.length,27);
  const grants=new Set();
  const site=server(measured,id=>grants.has(id)).listen(5118,'127.0.0.1');
  const browser=await chromium.launch({executablePath:process.env.STAGE_CHROME});
  const label='Sample '+randomUUID().slice(0,8);
  try{
    const a=await visitor(browser,'1016',1366), b=await visitor(browser,'8418',390);
    await b.menu('Visitor reference');
    const ref=await b.f.locator('dialog p').first().innerText();
    assert.match(ref,/^[a-f0-9]{24}$/);
    grants.add(ref);
    await b.btn('Done').click();
    await b.page.reload();
    await a.open();
    await b.open();
    assert.equal(await a.btn('Close discussion').count(),0);
    await b.btn('Close discussion').waitFor();
    await a.btn('More imported messages').click();
    await a.get('.topic-message-card').nth(24).waitFor();
    const first=a.get('.topic-description-actions .reply-btn');
    await first.click();
    await a.input.fill('unsent reply');
    const pane=a.f.locator('#section-modal-body');
    await a.btn('Refresh messages').scrollIntoViewIfNeeded();
    const scroll=await pane.evaluate(m=>m.scrollTop);
    await a.btn('Refresh messages').evaluate(b=>b.click());
    await a.page.waitForTimeout(700);
    assert.equal(await pane.evaluate(m=>m.scrollTop),scroll);
    assert.equal(await a.input.inputValue(),'unsent reply');
    await a.btn('Cancel reply').waitFor();
    console.log('Seed page, reply target and unsent draft preserved.');
    await a.input.fill(label+' <img src=x onerror=alert(1)>');
    const started=Date.now();
    await a.send.evaluate(b=>{b.click();b.click();});
    await a.card(label).waitFor();
    assert.equal(await a.card(label).locator('img').count(),0);
    assert.equal(await a.card(label).count(),1);
    const post=(await thread.collection('posts').where('uid','==','1016').get()).docs.find(d=>d.get('text').includes(label));
    assert(post.get('parentID').startsWith('seed-'));
    await b.card(label).waitFor();
    console.log('Remote notification delivered in',Date.now()-started,'ms from send, including commit.');
    await b.btn('Refresh messages').click();
    await b.page.waitForTimeout(500);
    await b.card(label).locator('.reply-btn').click();
    await b.input.fill('Visitor reply '+started);
    await b.send.click();
    await b.card('Visitor reply '+started).first().waitFor();
    await b.card(label).locator('.react-toggle-btn').click();
    await b.card(label).locator('[data-reaction=good]').click();
    await b.card(label).getByText('good 1').waitFor();
    await b.card(label).locator('.react-toggle-btn').click();
    await b.card(label).locator('[data-reaction=funny]').click();
    await b.card(label).getByText('funny 1').waitFor();
    assert(await b.card(label).locator('[data-reaction=flood]').isDisabled());
    await b.card(label).locator('.react-toggle-btn').click();
    await b.card(label).locator('[data-reaction=funny]').click();
    await b.card(label).getByText('funny 1').waitFor({state:'detached'});
    await a.card(label).getByText('good 1').waitFor();
    await b.page.waitForTimeout(700);
    const focus=Date.now();
    count.rows=count.requests=0;
    await a.page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await a.page.waitForTimeout(1100);
    assert(count.requests>=3);
    console.log('Focus refresh observation window ms, requests, transaction documents',Date.now()-focus,count.requests,count.rows);
    await a.card('Visitor reply '+started).first().locator('.parent-link').waitFor();
    await a.card(label).scrollIntoViewIfNeeded();
    if(process.env.STAGE_SHOTS)await a.page.screenshot({path:process.env.STAGE_SHOTS+'/discussion.png'});
    console.log('Double-send, markup, cross-session reply, reaction limit and withdrawal passed.');
    await b.page.keyboard.press('Escape');
    await b.page.keyboard.press('Escape');
    await b.menu('Moderation');
    await b.f.getByLabel('Profile ID').fill('1016');
    await b.btn('Find activity').click();
    const candidates=b.f.locator('dialog article').filter({hasText:'thread.reply'});
    await candidates.first().waitFor();
    let corrected=false;
    for(const row of await candidates.all()){
      await row.getByRole('button',{name:'Preview correction'}).click();
      await row.getByLabel('Correction reason').waitFor();
      if(!(await row.innerText()).includes(label))continue;
      await row.getByLabel('Correction reason').fill('Fixture moderator test');
      await row.getByRole('button',{name:'Confirm correction'}).click();
      await row.getByText('hidden',{exact:true}).waitFor();
      corrected=true;
      break;
    }
    assert(corrected);
    await b.btn('Done').click();
    await a.card('[Removed]').first().waitFor();
    assert(!(await a.get('#reader-provenance').textContent()).includes(label));
    await a.card('Visitor reply '+started).first().waitFor();
    assert.equal((await post.ref.get()).get('removed'),true);
    await b.open();
    await b.btn('Close discussion').click();
    await b.btn('Confirm').click();
    await b.get('.topic-send-btn:disabled').waitFor();
    await a.get('.topic-send-btn:disabled').waitFor();
    assert((await thread.get()).exists);
    assert.deepEqual(await original(),before);
    assert.equal(await a.f.locator('.topic-input-row input:disabled').count()>0,true);
    assert.deepEqual(errors,[]);
    console.log('Moderator removal, tombstone, surviving reply, manual closure and seed equality passed.');
  }finally{
    await browser.close();
    site.close();
    for(const id of ['1016','8418']){
      const l=await db.collection('sandboxProfileLeases').doc(id).get();
      if(l.exists && l.get('uid').startsWith('stage6d-')){
        await db.collection('sandboxAdoptions').doc(l.get('uid')).delete();
        await l.ref.delete();
      }
    }
  }
}
run().catch(e=>{console.error(e.stack.slice(0,690));process.exitCode=1;});
