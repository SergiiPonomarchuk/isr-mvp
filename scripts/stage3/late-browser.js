'use strict';
// All traffic is intercepted on the reserved rehearsal origin. Only the
// driver can delay deliveries or change the synthetic grant and profile.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const {build}=require('./build');
const {origin}=require('./access-rehearsal');
const {adapter,uid,profile}=require('./interface-access');

const original={...profile};
const topic={id:'53',title:'Library crossing',phase:'chat',origin:'imported',
  description:'A safer route to the library',member:{user_id:'3976',count:2,
    relevance_score:1,expertise_score:1,isr_score:1},options:[],tasks:[]};
const frame=page=>page.frameLocator('#reader');
const input=page=>frame(page).locator('#section-modal-body .topic-input-row input');
const sendButton=page=>frame(page).locator('#section-modal-body .topic-send-btn');
const draft='Keep the library crossing clear';
async function dashboard(page){
  await frame(page).locator('#sandbox-refresh').waitFor();
  assert((await frame(page).locator('.menu-user-name').innerText())===profile.displayName);
}
async function enter(page){
  await page.goto(origin+'/');
  await page.locator('#consent').check();
  await page.locator('#continue').click();
  await page.locator('#profiles').selectOption(profile.id);
  await page.locator('#adopt').click();
  await dashboard(page);
}
async function chat(page,mode='pointer',onPress){
  await page.bringToFront();
  // Wait for the dashboard data before using the stable section link.
  await frame(page).locator('.dash-card[data-section=chat] .dash-card-preview').waitFor();
  const link=frame(page).locator('.summary-link[data-section=chat]');
  if(mode!=='keyboard'){
    // A newly attached opaque frame can paint before Chrome routes
    // pointer input to it. Confirm hover in the child before pressing.
    const box=await link.boundingBox();
    assert(box);
    const until=Date.now()+9000;
    for(let i=0;;i++){
      await page.mouse.move(box.x+box.width/2+i%2,box.y+box.height/2);
      if(await link.evaluate(el=>el.matches(':hover')))break;
      assert(Date.now()<until,'Pointer never reached the Discussions button');
      await page.evaluate(()=>new Promise(requestAnimationFrame));
    }
  }
  if(mode==='keyboard')await link.press('Enter');
  else if(mode==='refresh'){
    // Refresh between press and release. A replacement button cannot
    // receive the original click, even if it looks identical.
    assert.equal(await link.textContent(),'Discussions: 1');
    const button=await link.elementHandle();
    await button.evaluate(el=>el.addEventListener('pointerdown',()=>el.dataset.pressed='yes',{once:true}));
    await page.mouse.down();
    try{
      assert(await button.evaluate(el=>el.dataset.pressed==='yes'));
      onPress();
      await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
      await frame(page).getByRole('button',{name:'Discussions: 2',exact:true}).waitFor();
      assert(await button.evaluate(el=>el.isConnected&&el.textContent.trim()==='Discussions: 2'));
    }finally{await page.mouse.up();}
  }else await link.click();
  await frame(page).locator('#section-modal-body [data-topic-id="53"]').click();
  await input(page).waitFor();
}
async function exercise(browser,assets,from,scenario){
  const app=adapter(assets,from),gateway=app.gateway;
  const context=await browser.newContext();
  context.setDefaultTimeout(18000);
  const old=await context.newPage(),fresh=await context.newPage();
  const faults=[],sent=[];
  let more=false;
  context.on('serviceworker',()=>faults.push('service worker'));
  let hold,unblock,offline,binding;
  const attempts=[];
  // Model a suspended tab missing both sign-in and adoption broadcasts.
  await old.addInitScript(()=>{
    if(window!==parent)return;
    window.BroadcastChannel=class extends BroadcastChannel{
      constructor(name){
        super(name);
        this.addEventListener('message',event=>event.stopImmediatePropagation());
      }
    };
  });
  for(const page of [old,fresh])page.on('pageerror',err=>faults.push(err.name));
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin){faults.push('origin');return route.abort();}
    const page=req.frame().page();
    const data=url.pathname==='/reader'?req.postDataJSON():{};
    if(data.command==='post')attempts.push(data.operationId);
    if(offline===page)return route.abort('internetdisconnected');
    const delay=page===old&&hold&&data.command===hold.command?hold:null;
    if(delay)hold=null;
    const request={path:url.pathname+url.search,origin:url.origin,method:req.method(),
      frameNavigation:req.isNavigationRequest()&&req.frame().parentFrame()===page.mainFrame(),
      headers:{...await req.allHeaders(),host:url.host},raw:req.postData()||''};
    if(delay?.before)await delay.wait();
    const response=await app.handle(page===old?0:1,request);
    // Supply only the discussion fixture, after normal authorization.
    if(response.status===200&&data.command==='dashboard'){
      const body=JSON.parse(response.body);
      body.entries=[{...topic,member:{...topic.member,user_id:body.profile.uid}}];
      if(more&&page===old)body.entries.push({...body.entries[0],id:'54',title:'Library hours'});
      response.body=JSON.stringify(body);
    }
    if(response.status===200&&data.command==='detail')
      response.body=JSON.stringify({rows:[],next:null,writable:true,version:'example'});
    if(response.status===200&&data.command==='post')
      sent.push({fromFresh:page===fresh,text:data.text,lease:data.leaseId});
    if(response.status===200&&data.command==='adopt'&&page===fresh)
      binding=JSON.parse(response.body).leaseId;
    if(delay&&!delay.before)await delay.wait();
    if(delay)assert.equal(response.status,delay.before?401:200);
    await route.fulfill(response);
  });
  try{
    await old.bringToFront();
    await enter(old);
    const command=scenario==='refusal'?'dashboard':scenario;
    let held;
    const started=new Promise(resolve=>{held=resolve;});
    const gate=new Promise(resolve=>{unblock=resolve;});
    if(scenario!=='offline'){
      hold={command,before:scenario==='refusal',wait(){held();return gate;}};
      if(command==='dashboard')await frame(old).locator('#sandbox-refresh').click();
      else{
        await frame(old).locator('#menu-button').click();
        if(command==='release')await frame(old).locator('#menu a').filter({hasText:'Release profile'}).click();
        else await frame(old).locator('#logout-link').click();
      }
      await Promise.race([started,old.waitForTimeout(9000).then(()=>{throw Error('Not intercepted');})]);
    }else{
      await chat(old);
      await input(old).fill('Previous private draft');
      offline=old;
      await old.evaluate(()=>window.dispatchEvent(new Event('offline')));
    }
    gateway.revoke(uid);
    const cutoff=gateway.now;
    gateway.invite(uid,{epoch:3,withdrawal:{epoch:2,outcome:'released'},reinvitedAt:{toMillis:()=>cutoff}});
    gateway.advance(10);
    Object.assign(profile,{id:'3976',displayName:'Second Bilim Example'});
    await fresh.bringToFront();
    await enter(fresh);
    await chat(fresh,scenario==='exit'?'keyboard':'pointer');
    assert.equal(await input(fresh).inputValue(),'');
    await input(fresh).fill(draft);
    const editor=await input(fresh).elementHandle();
    let navigations=0;
    fresh.on('framenavigated',()=>navigations++);
    const recovered=old.waitForResponse(r=>r.url()===origin+'/reader'&&
      r.request().postDataJSON().command==='dashboard'&&r.status()===200);
    if(offline){
      offline=null;
      await old.evaluate(()=>window.dispatchEvent(new Event('online')));
    }else unblock();
    await recovered;
    await dashboard(old);
    if(scenario==='offline'){
      await chat(old,'refresh',()=>{more=true;});
      assert.equal(await input(old).inputValue(),'');
      await fresh.bringToFront();
    }
    assert.equal(navigations,0);
    assert(await editor.evaluate(el=>el.isConnected));
    assert.equal(await input(fresh).inputValue(),draft);
    assert.equal(sent.length,0);
    assert.equal(attempts.length,0);
    if(scenario==='offline'){
      offline=fresh;
      await sendButton(fresh).click();
      await frame(fresh).getByText(/Delivery unconfirmed/).waitFor();
      assert.equal(await input(fresh).inputValue(),draft);
      await fresh.evaluate(()=>window.dispatchEvent(new Event('offline')));
      await fresh.locator('#reader').waitFor({state:'hidden'});
      offline=null;
      const checked=fresh.waitForResponse(r=>r.url()===origin+'/reader'&&
        r.request().postDataJSON().command==='session'&&r.status()===200);
      await fresh.evaluate(()=>window.dispatchEvent(new Event('online')));
      await checked;
      await fresh.locator('#reader').waitFor({state:'visible'});
      assert.equal(await input(fresh).inputValue(),draft);
      await frame(fresh).getByText('Refresh messages',{exact:true}).click();
      await frame(fresh).getByText(/Delivery unconfirmed/).waitFor({state:'hidden'});
      assert.equal(await input(fresh).inputValue(),draft);
      assert.equal(sent.length,0);
    }
    await sendButton(fresh).click();
    await frame(fresh).locator('#section-modal-body .topic-input-row input:placeholder-shown').waitFor();
    assert(binding&&sent.length===1&&sent[0].fromFresh&&sent[0].lease===binding&&sent[0].text===draft);
    assert.equal(attempts.length,scenario==='offline'?2:1);
    assert(attempts[0]&&new Set(attempts).size===1);
    assert.equal(gateway.operations.filter(k=>k==='post').length,1);
    if(faults.length)console.log('Browser errors',faults);
    assert.deepEqual(faults,[]);
    console.log(scenario,'recovered, draft intact, one explicit post under the new lease');
  }finally{
    unblock?.();
    Object.assign(profile,original);
    await context.close();
    await app.gateway.close();
  }
}
async function run(){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'bilim-late-'));
  let browser;
  try{
    const out=path.join(temp,'trial');
    const m=build(out,'trial',15169);
    const assets=new Map(Object.entries(m.assets).map(([route,a])=>[route,fs.readFileSync(path.join(out,a.file))]));
    browser=await chromium.launch({executablePath:process.env.STAGE_CHROME,
      args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});
    for(const scenario of ['offline','release','exit','refusal']){
      console.log('Checking',scenario);
      await exercise(browser,assets,m.origin,scenario);
    }
  }finally{
    await browser?.close();
    fs.rmSync(temp,{recursive:true,force:true});
  }
}
if(require.main===module)run().catch(e=>{
  console.error('Late response check failed',e.code||e.name,e.stack.split('\n')
    .filter(l=>l.startsWith('    at ')&&l.includes('late-browser.js')).slice(0,4));
  process.exitCode=1;
});
