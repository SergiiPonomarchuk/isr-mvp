'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {getFirestore}=require('firebase-admin/firestore');
const {initializeApp}=require('firebase-admin/app');
const {PROJECT}=require('../../functions/sandbox/operations');
const {server}=require('./server');
const origin='http://127.0.0.1:5118';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18089');
assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
const db=getFirestore(initializeApp({projectId:PROJECT}));
async function test(){
  const site=server(db).listen(5118,'127.0.0.1');
  const browser=await chromium.launch({executablePath:process.env.STAGE_CHROME});
  try{
    const send=(headers,data)=>fetch(origin+'/reader',{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(data)});
    assert.equal((await send({origin:'http://127.0.0.1:5018'},{command:'enter'})).status,403);
    assert.equal((await send({origin},{command:'dashboard'})).status,401);
    const enter=await send({origin},{command:'enter'});
    const view=(await enter.json()).view;
    const headers={origin,cookie:enter.headers.get('set-cookie').split(';')[0],'x-sandbox-view':view};
    for(const command of ['send','post','support','createFollowUp','ballot','audit','remove','addTask'])
      assert.equal((await send(headers,{command})).status,403);
    await send(headers,{command:'exit'});
    assert.equal((await send(headers,{command:'session'})).status,401);
    const p=await browser.newPage({viewport:{width:1366,height:900}});
    p.setDefaultTimeout(9000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message.slice(0,130)));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,90));});
    await p.route('**/*',route=>{
      const u=new URL(route.request().url());
      if(u.origin!==origin){errors.push('Unexpected origin');return route.abort();}
      return route.continue();
    });
    try{
      await p.goto(origin);
      await p.click('#signin');
      await p.selectOption('#profiles','1016');
      await p.click('#adopt');
      const f=p.frameLocator('#reader');
      await f.locator('#menu-button').waitFor();
      await f.locator('.summary-link').filter({hasText:'Active votes: 4 · Pending: 4'}).waitFor();
      assert.deepEqual(await f.locator('.summary-link').allTextContents(),
        ['Discussions: 6','Active votes: 4 · Pending: 4','To Do: 1']);
      assert(!/undefined|NaN/.test(await f.locator('body').innerText()));
      if(process.env.STAGE_SHOTS) await p.screenshot({path:process.env.STAGE_SHOTS+'/dashboard.png'});
      await f.locator('.dash-card[data-section=chat]').click();
      const rows=f.locator('#section-modal-body [data-topic-id]');
      assert.equal(await rows.count(),6);
      await rows.first().click();
      await f.locator('#reader-provenance').waitFor();
      await p.keyboard.press('Escape');
      await p.keyboard.press('Escape');
      for(const key of ['voting','tasks']){
        await f.locator('.dash-card[data-section='+key+']').click();
        await rows.first().click();
        await f.locator('#reader-provenance').waitFor();
        await p.keyboard.press('Escape');
        await p.keyboard.press('Escape');
      }
      for(const key of ['values','profile']){
        await f.locator('#menu-button').click();
        await f.locator('#menu [data-section='+key+']').click();
        await p.waitForTimeout(250);
        if(key==='values') {
          await f.locator('#reader-values').waitFor();
          assert.match(await f.locator('#reader-values').innerText(),/112 of 145/);
        }
        await p.keyboard.press('Escape');
      }
      await f.locator('#menu-button').click();
      await f.locator('#menu [data-section=actions]').click();
      await f.locator('#action-sources').waitFor();
      assert.equal(await f.locator('#action-sources').innerText(),'Grouped (10)Individual (10)');
      await f.locator('#action-sources button').last().click();
      await f.locator('#action-sources button').first().waitFor();
      assert.equal(await f.locator('#section-modal-body #actions-list-container .topic-item').count(),10);
      await p.keyboard.press('Escape');
      await f.locator('#menu-button').click();
      await f.getByText('Issue history',{exact:true}).click();
      const entry=f.locator('#section-modal-body details').first();
      await entry.locator('summary').first().click();
      await entry.getByText('View messages and members',{exact:true}).click();
      await entry.locator('#reader-provenance').waitFor();
      await p.keyboard.press('Escape');
      await f.locator('#menu-button').click();
      await f.getByText('Release profile',{exact:true}).click();
      await p.locator('#profiles').waitFor();
      await p.setViewportSize({width:390,height:844});
      await p.fill('#search','8418');
      await p.waitForFunction(()=>Array.from(document.querySelectorAll('#profiles option')).map(x=>x.value).join() === '8418');
      await p.selectOption('#profiles','8418');
      await p.click('#adopt');
      await f.locator('#menu-button').waitFor();
      await f.locator('.summary-link').filter({hasText:'Active votes: 40 · Pending: 40'}).waitFor();
      assert.match((await f.locator('.summary-link').allTextContents())[1],/Active votes: 40/);
      if(process.env.STAGE_SHOTS)await p.screenshot({path:process.env.STAGE_SHOTS+'/mobile.png'});
      await f.locator('#menu-button').click();
      await f.locator('#logout-link').click();
      await p.locator('#signin').waitFor();
      assert.equal(await p.locator('#reader').count(),0);
      console.log('Desktop, mobile, imported action sources, authenticated reads, release and sign-out passed.');
    }finally{assert.deepEqual(errors,[]);}
  }finally{
    await browser.close();site.close();
  }
}
test().catch(e=>{console.log(e.stack.slice(0,600));process.exitCode=1;});
