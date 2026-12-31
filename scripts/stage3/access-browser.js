'use strict';
// Chrome exercise only. Fulfill every request in memory on a reserved invalid
// domain. Never start a server, navigate to a real host or persist a profile.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {build}=require('./build');
const {rehearsal,origin,shell}=require('./access-rehearsal');

async function run(){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'access-chrome-'));
  let browser,gateway;
  try{
    const out=path.join(temp,'trial');
    const manifest=build(out,'trial',15169);
    const assets=new Map(Object.entries(manifest.assets).map(([route,a])=>
      [route,fs.readFileSync(path.join(out,a.file))]));
    gateway=rehearsal(assets);
    const connection=gateway.connect(),uid='demo-browser';
    gateway.invite(uid);
    browser=await chromium.launch({executablePath:process.env.STAGE_CHROME,
      args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});
    const context=await browser.newContext({serviceWorkers:'block'});
    const first=await context.newPage(),second=await context.newPage();
    let blocked=0;
    await context.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin!==origin){blocked++;return route.abort();}
      const response=await gateway.request(request.frame().page()===first?0:1,connection,{
        path:url.pathname+url.search,origin:url.origin,method:request.method(),
        headers:{...await request.allHeaders(),host:url.host},raw:request.postData()||''
      });
      await route.fulfill(response);
    });
    const get=(page,path)=>page.evaluate(async path=>{
      const response=await fetch(path,{cache:'no-store'});
      return {status:response.status,bytes:(await response.arrayBuffer()).byteLength};
    },path);
    const post=(page,path,data,headers={})=>page.evaluate(async args=>{
      const response=await fetch(args.path,{method:'POST',
        headers:{'Content-Type':'application/json',...args.headers},body:JSON.stringify(args.data)});
      return {status:response.status,data:await response.json()};
    },{path,data,headers});
    for(const page of [first,second]){
      const response=await page.goto(origin+'/');
      assert.equal(await response.text(),shell);
      assert.equal((await get(page,'/frame')).status,403);
    }
    async function signIn(){
      const challenge=await post(first,'/session/challenge',{consent:true});
      assert.equal(challenge.status,200);
      const {nonce}=challenge.data;
      const login=await post(first,'/session/login',{nonce,proof:gateway.proof(connection,nonce,uid)});
      assert.equal(login.status,200);
      const cookies=await context.cookies(origin);
      assert.equal(cookies.length,1);
      const c=cookies[0];
      assert(/^__Host-bilim-[a-f0-9-]{36}$/.test(c.name)&&c.domain==='bilim.invalid'&&c.path==='/'&&
        c.secure&&c.httpOnly&&c.sameSite==='Strict');
      assert.equal(await first.evaluate(()=>document.cookie.length),0);
      const headers={'x-sandbox-csrf':login.data.csrf};
      const identity=await post(second,'/reader',{command:'identify'},headers);
      assert.equal(identity.status,200);
      assert(identity.data.view);
      headers['x-sandbox-view']=identity.data.view;
      return headers;
    }
    const headers=await signIn();
    for(const page of [first,second]){
      const frame=await get(page,'/frame');
      assert.equal(frame.status,200);
      assert.equal(frame.bytes,assets.get('/frame').length);
      assert.equal((await post(page,'/reader',{command:'profiles'},headers)).status,200);
    }
    assert.equal((await post(first,'/reader',{command:'exit'})).status,403);
    assert.equal((await post(second,'/reader',{command:'exit'},headers)).status,200);
    assert.equal((await context.cookies(origin)).length,0);
    assert.equal((await get(first,'/frame')).status,403);
    const next=await signIn();
    assert.equal((await post(first,'/reader',{command:'profiles'},headers)).status,403);
    gateway.revoke(uid);
    for(const page of [first,second]){
      assert.equal((await get(page,'/frame')).status,403);
      assert.equal((await post(page,'/reader',{command:'profiles'},next)).status,401);
      assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
    }
    assert.equal(blocked,0);
    console.log('PASS: two intercepted tabs, guarded frame, cookie flags, CSRF, logout, fresh login, revocation');
  }finally{
    await browser?.close();
    await gateway?.close();
    fs.rmSync(temp,{recursive:true,force:true});
  }
}
if(require.main===module)run().catch(e=>{
  console.error('Offline browser check failed',e.code||e.name,e.stack.split('\n').find(l=>l.includes('access-browser.js')));
  process.exitCode=1;
});
