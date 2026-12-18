'use strict';
// Run with Playwright and Chromium. The control page is fulfilled from disk,
// never navigates to the old host and never loads a Firebase SDK or config.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {once} = require('node:events');
const {server, assets, modules, root} = require('./server');
const origin = 'http://127.0.0.1:5028';
const out = process.env.STAGE_SHOTS;
const files = assets();
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const reference = new Map();
const pageHtml = read('index.html');
const first = pageHtml.indexOf('<div class="navbar">');
const last = pageHtml.indexOf('<!-- Firebase SDK Compat -->');
assert(first > 0 && last > first);
reference.set('/dashboard', '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,">' +
  '<link rel="stylesheet" href="/styles.css"></head><body data-mode="sandbox-fixture" data-project="demo-isr-sandbox">' +
  pageHtml.slice(first,last) + '<script src="/fixture.js"></script><script src="/control.js"></script>' +
  [...modules, 'main'].map(m=>'<script src="/'+m+'.js"></script>').join('') + '</body></html>');
reference.set('/control.js', "window.firebase={apps:[{}],...stage.reader};" +
  "for(const key of ['userId','userName']) sessionStorage.setItem(key,stage.session.getItem(key));");
for (const m of [...modules,'main']) reference.set('/'+m+'.js',read('js/'+m+'.js'));
for (const name of ['/styles.css','/isr-logo.png','/fixture.js']) reference.set(name, files.get(name));

async function run(browser, viewport, control) {
  const prefix = (viewport.width > 500 ? 'desktop' : 'mobile') + (control ? '-original' : '-sandbox');
  const p = await browser.newPage({viewport, locale:'en-US', timezoneId:'UTC', serviceWorkers:'block'});
  p.setDefaultTimeout(4000);
  const errors = [], requests = [], images = {}, states = {};
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,120));});
  await p.clock.setFixedTime(new Date('2026-12-18T12:00:00Z'));
  await p.route('**/*',route=>{
    const req = route.request();
    const url = new URL(req.url());
    const file = url.pathname;
    requests.push(file);
    if (url.origin !== origin || url.search || req.method() !== 'GET' ||
        !(control ? reference : files).has(file) ||
        !['document','script','stylesheet','image'].includes(req.resourceType())) {
      errors.push('Unexpected request: '+file);
      return route.abort();
    }
    if (!control) return route.continue();
    return route.fulfill({body:reference.get(file),contentType:file === '/dashboard' ? 'text/html' :
      file.endsWith('.png') ? 'image/png' : file.endsWith('.css') ? 'text/css' : 'text/javascript'});
  });
  async function capture(name) {
    await p.mouse.move(0,0);
    await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await p.waitForTimeout(450);
    const image = await p.screenshot({fullPage:['picker','dashboard','empty-dashboard'].includes(name), animations:'disabled'});
    if (out) fs.writeFileSync(path.join(out,prefix+'-'+name+'.png'),image);
    if (name==='picker') return;
    images[name] = image;
    states[name] = await p.evaluate(()=>({
      content:document.body.innerText,
      layers:[...document.querySelectorAll('[class*="overlay"],[role="dialog"]')]
        .filter(e=>e.getClientRects().length && getComputedStyle(e).visibility!=='hidden')
        .map(e=>e.id || e.className)
    }));
  }
  try {
    if (control) {
      await p.addInitScript(()=>{if (!sessionStorage.getItem('sandbox.stage1.sample')) sessionStorage.setItem('sandbox.stage1.sample','101');});
      await p.goto(origin+'/dashboard');
    } else {
      await p.goto(origin);
      await p.click('#signin');
      await p.waitForSelector('#profiles option[value="101"]',{state:'attached'});
      await capture('picker');
      await p.selectOption('#profiles','101');
      await p.click('#adopt');
      await p.waitForURL('**/dashboard');
    }
    await p.waitForSelector('.menu-user-name:has-text("Mira Novak")',{state:'attached'});
    await capture('dashboard');
    assert.equal(await p.innerText('#menu-button .initials-avatar'),'MN');
    const modal = '#section-modal-body ';
    const open = key=>p.click('.dash-card[data-section='+key+']');
    const esc = ()=>p.keyboard.press('Escape');
    await open('chat');
    await capture('chat');
    const order=()=>p.locator(modal+'[data-topic-id]').evaluateAll(rows=>rows.map(r=>r.dataset.topicId));
    assert.deepEqual(await order(),['square','library']);
    await p.click(modal+'[data-chat-sort=important]');
    await capture('important');
    assert.deepEqual(await order(),['library','square']);
    await p.click(modal+'[data-topic-id=square]');
    await p.waitForSelector(modal+'.topic-send-btn');
    await capture('thread');
    await p.click(modal+'[data-meta=Relevance]');
    await capture('relevance');
    assert.deepEqual(states.relevance.layers,['section-modal-overlay','proposal-modal-overlay']);
    await esc();
    await capture('back');
    assert.deepEqual(states.back.layers,['section-modal-overlay']);
    if (!control) {
      await p.click(modal+'.topic-send-btn');
      await p.waitForSelector('#stage-notice');
      await p.waitForSelector('#stage-notice',{state:'detached'});
    }
    await esc();
    await esc();
    for (const key of ['voting','tasks','actions','values','profile','settings']) {
      if (['voting','tasks'].includes(key)) await open(key);
      else {
        await p.focus('#menu-button');
        await p.keyboard.press('Enter');
        await p.click('#menu [data-section='+key+']');
      }
      await capture(key);
      await esc();
    }
    assert.equal(requests.filter(file=>file==='/main.js').length,1);
    if (!control) {
      assert.equal(await p.evaluate(()=>typeof window.firebase),'undefined');
      await p.click('#menu-button');
      await p.click('#logout-link');
      await p.waitForURL(origin+'/');
      await p.click('#signin');
      await p.selectOption('#profiles','103');
      await p.click('#adopt');
    } else {
      await p.evaluate(()=>sessionStorage.setItem('sandbox.stage1.sample','103'));
      await p.reload();
    }
    await p.waitForSelector('.menu-user-name:has-text("Nina Keller")',{state:'attached'});
    assert.equal(await p.innerText('#menu-button .initials-avatar'),'NK');
    await capture('empty-dashboard');
    await open('chat');
    await capture('empty');
    assert.deepEqual(await order(),[]);
    assert(!states.empty.content.includes('Mira Novak'));
    assert.equal(requests.filter(file=>file==='/main.js').length,2);
    assert.deepEqual(errors,[]);
    console.log(prefix,'allowed requests:',[...new Set(requests)].join(' '));
    return {images,states};
  } finally {
    if (errors.length) console.error(errors.slice(0,4));
    await p.context().close();
  }
}

async function isolation(browser) {
  const get = (url,headers={}) => new Promise((resolve,reject)=>{
    http.get(origin+url,{headers},res=>{
      res.resume();
      resolve(res);
    }).on('error',reject);
  });
  for (const url of ['/?emulator=1','/dashboard?publication_fixture=1','/?pending_review_fixture=1',
    '/firebase-config.js','/js/main.js','/__/firebase/init.js','/../.env']) {
    assert.equal((await get(url)).statusCode,404);
  }
  assert.equal((await get('/',{Host:'localhost:5028'})).statusCode,404);
  assert.equal((await get('/',{Origin:'http://127.0.0.1:5018'})).statusCode,404);
  assert.match((await get('/dashboard')).headers['content-security-policy'],/connect-src 'none'/);
  for (const test of ['missing mode','wrong project','existing Firebase','wrong origin']) {
    const page=await browser.newPage({serviceWorkers:'block'});
    const requests=[];
    await page.addInitScript(name=>{
      if (name==='existing Firebase') window.firebase={apps:[{}]};
    },test);
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      requests.push(url.pathname);
      if (url.pathname==='/') {
        let html=files.get('/');
        if (test==='missing mode') html=html.replace('data-mode','data-disabled');
        if (test==='wrong project') html=html.replace('demo-isr-sandbox','wrong');
        return route.fulfill({body:html,contentType:'text/html'});
      }
      if (!files.has(url.pathname)) return route.abort();
      return route.fulfill({body:files.get(url.pathname),contentType:url.pathname.endsWith('js') ?
        'text/javascript' : url.pathname.endsWith('css') ? 'text/css' : 'image/jpeg'});
    });
    await page.goto(test==='wrong origin' ? 'http://localhost:5028/' : origin);
    assert.match(await page.innerText('body'),/Stage 1 unavailable/);
    assert.equal(await page.evaluate(()=>typeof window.stage),'undefined');
    assert(!requests.includes('/main.js'));
    await page.context().close();
  }
  console.log('Rejected wrong host, origin, project, missing mode, prior SDK, query flags and unknown paths');
}

async function main() {
  if (out) fs.mkdirSync(out,{recursive:true});
  const site=server().listen(5028,'127.0.0.1');
  await once(site,'listening');
  try {
    const browser=await chromium.launch({executablePath:process.env.STAGE_CHROME});
    try {
      await isolation(browser);
      for (const viewport of [{width:1366,height:900},{width:390,height:844}]) {
        const original=await run(browser,viewport,true);
        const preview=await run(browser,viewport,false);
        for (const name of Object.keys(original.images)) {
          assert.deepEqual(preview.states[name],original.states[name],name);
          assert(preview.images[name].equals(original.images[name]),name+' image differs');
        }
        console.log(viewport.width,'matched',Object.keys(original.images).length,'frames');
      }
    } finally {await browser.close();}
  } finally {site.close();}
}
main().catch(err=>{console.error(err.stack.slice(0,750));process.exitCode=1;});
