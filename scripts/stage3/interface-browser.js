'use strict';
// All navigation stays inside Playwright interception at a reserved origin.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const {build}=require('./build');
const {origin}=require('./access-rehearsal');
const {adapter,profile,uid}=require('./interface-access');

async function run(){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'bilim-interface-'));
  let browser,app;
  try{
    const out=path.join(temp,'trial');
    const manifest=build(out,'trial',15169);
    const assets=new Map(Object.entries(manifest.assets).map(([route,a])=>
      [route,fs.readFileSync(path.join(out,a.file))]));
    app=adapter(assets,manifest.origin);
    const {gateway}=app;
    browser=await chromium.launch({executablePath:process.env.STAGE_CHROME,
      args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});
    const context=await browser.newContext();
    context.setDefaultTimeout(8000);
    await context.clock.install({time:gateway.now});
    await context.addInitScript(()=>{
      if(window===parent)return;
      // Record counts only. Never retain request bodies or message contents.
      const audit=window.frameAudit={messages:0,forbidden:false};
      addEventListener('message',event=>{
        if(event.source!==parent)return;
        audit.messages++;
        const value=JSON.stringify(event.data);
        if(/"(csrf|cookie|uidToken|proof|nonce|sessionId|leaseId|view|token|accountUid)"\s*:|demo-invited|__Host-bilim|[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}/i.test(value))
          audit.forbidden=true;
      });
    });
    const first=await context.newPage(),second=await context.newPage(),tabs=[first,second];
    const failures=[];
    let bytes=0;
    for(const page of tabs){
      page.on('pageerror',error=>failures.push(error.name));
      page.on('console',msg=>{
        if(msg.type()==='error'&&msg.text().includes('Content Security Policy'))failures.push('CSP');
      });
    }
    await context.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin!==origin){failures.push('unexpected origin');return route.abort();}
      const page=request.frame().page();
      const headers=await request.allHeaders();
      const response=await app.handle(tabs.indexOf(page),{
        path:url.pathname+url.search,origin:url.origin,method:request.method(),
        frameNavigation:request.isNavigationRequest()&&request.frame().parentFrame()===page.mainFrame(),
        headers:{...headers,host:url.host},raw:request.postData()||''
      });
      if(url.pathname==='/frame'){
        if(response.status===200)bytes=Buffer.byteLength(response.body);
      }
      if(request.frame()!==page.mainFrame()&&url.pathname!=='/frame')failures.push('frame subrequest');
      await route.fulfill(response);
    });
    const clean=async page=>{
      const ok=await page.evaluate(async()=>!localStorage.length&&!sessionStorage.length&&
        !document.cookie&&!window.name&&!(await indexedDB.databases()).length&&
        !(await caches.keys()).length&&!(await navigator.serviceWorker.getRegistrations()).length);
      assert(ok,'Unexpected browser storage');
    };
    const shell=async page=>{
      await page.locator('#continue').waitFor();
      assert(await page.locator('#continue').isDisabled());
      assert.equal(await page.locator('#profiles,#reader').count(),0);
      await clean(page);
    };
    const login=async page=>{
      await shell(page);
      await page.locator('#consent').check();
      await page.locator('#continue').click();
    };
    const frame=page=>page.frameLocator('#reader');
    const ready=async page=>{
      await frame(page).locator('#sandbox-refresh').waitFor().catch(e=>{
        console.log('Error types',failures,'operations',gateway.operations.slice(-8));
        throw e;
      });
      assert.equal(await page.locator('#reader').getAttribute('sandbox'),'allow-scripts');
      const isolated=await frame(page).locator('body').evaluate(()=>{
        const denied=read=>{try{read();return false;}catch(err){return err.name==='SecurityError';}};
        return self.origin==='null'&&denied(()=>parent.document)&&denied(()=>document.cookie)&&
          denied(()=>localStorage.length)&&denied(()=>sessionStorage.length)&&
          !window.readerSession&&window.frameAudit.messages>0&&!window.frameAudit.forbidden;
      });
      assert(isolated,'Frame isolation or message audit failed');
      assert.equal(await frame(page).locator('.menu-user-name').innerText(),profile.displayName);
      await clean(page);
    };
    const select=async page=>{
      await page.locator('#profiles option[value="'+profile.id+'"]').waitFor({state:'attached'});
      assert.equal((await page.locator('#profile-count').innerText()),'(1)');
      await page.locator('#profiles').selectOption(profile.id);
      await page.locator('#adopt').click();
      await ready(page);
    };
    await first.goto(origin+'/');
    await login(first);
    await first.locator('#adopt').waitFor();
    gateway.advance(900000);
    await context.clock.fastForward(900000);
    await shell(first);
    console.log('Idle picker expired');
    await login(first);
    await select(first);
    assert(bytes>0);
    console.log('Signed in and adopted. Frame bytes before compression',bytes);
    await second.goto(origin+'/');
    await ready(second);
    await first.reload();
    await ready(first);
    assert.equal(gateway.operations.filter(k=>k==='adopt').length,1);
    console.log('Second tab and reload resumed the lease');
    const moderation=page=>frame(page).locator('#menu a').filter({hasText:'Moderation'});
    await moderation(first).waitFor({state:'attached'});
    gateway.advance(900000);
    await context.clock.fastForward(900000);
    await Promise.all(tabs.map(shell));
    console.log('Expiry cleared both work areas');
    await login(first);
    await ready(first);
    await second.reload();
    await ready(second);
    assert.equal(gateway.operations.filter(k=>k==='adopt').length,1);
    console.log('New sign-in resumed the same profile');
    const logout=async page=>{
      await frame(page).locator('#menu-button').click();
      await frame(page).locator('#logout-link').click();
      await Promise.all(tabs.map(shell));
      assert.equal((await context.cookies(origin)).length,0);
    };
    await logout(second);
    console.log('Dashboard logout cleared both tabs');
    await login(first);
    await select(first);
    await second.reload();
    await ready(second);
    const grant=gateway.grants.get(uid);
    grant.owner=false;
    grant.epoch++;
    await frame(first).locator('#sandbox-refresh').click();
    await Promise.all(tabs.map(shell));
    await login(first);
    await ready(first);
    await second.reload();
    await ready(second);
    for(const page of tabs)assert.equal(await moderation(page).count(),0);
    console.log('Reduced permissions required new login and removed moderation');
    gateway.revoke(uid);
    await frame(first).locator('#sandbox-refresh').click();
    await Promise.all(tabs.map(shell));
    await login(second);
    await second.getByText('Sandbox access unavailable.').waitFor();
    await shell(second);
    console.log('Withdrawal denied both tabs and repeat sign-in.');

    // Exercise an idle old dashboard and a new sign-in in another tab.
    const reinvite=()=>{
      const cutoff=gateway.now,epoch=gateway.grants.get(uid).epoch;
      gateway.invite(uid,{epoch:epoch+1,withdrawal:{epoch,outcome:'released'},reinvitedAt:{toMillis:()=>cutoff}});
      gateway.advance(10);
    };
    reinvite();
    await login(first);
    await select(first);
    gateway.revoke(uid);
    await second.reload();
    await shell(second);
    await ready(first);
    reinvite();
    const cleared=first.waitForResponse(r=>r.url()===origin+'/reader'&&r.request().postDataJSON().command==='profiles');
    await login(second);
    assert.equal((await cleared).status(),200);
    for(const page of tabs){
      await page.locator('#reader').waitFor({state:'detached'});
      await page.locator('#adopt').waitFor();
    }
    await select(second);
    await ready(first);
    console.log('New sign-in cleared the old dashboard. Adoption synchronized both tabs.');

    // Drop cross-tab notifications on one page to simulate missed delivery.
    // Leave the session script, cookie and original requests untouched.
    // Move the simulated clock past the six-challenge window before
    // starting another sign-in. Preserve the gateway's actual limit.
    gateway.advance(61000);
    await context.clock.fastForward(61000);
    await first.addInitScript(()=>{
      if(window!==parent)return;
      window.BroadcastChannel=class extends BroadcastChannel{
        constructor(name){
          super(name);
          this.addEventListener('message',event=>event.stopImmediatePropagation());
        }
      };
    });
    await first.reload();
    await ready(first);
    gateway.revoke(uid);
    await second.reload();
    await shell(second);
    reinvite();
    await login(second);
    await second.locator('#adopt').waitFor();
    const refused=first.waitForResponse(r=>r.url()===origin+'/reader');
    await frame(first).locator('#sandbox-refresh').click();
    assert.equal((await refused).status(),403);
    await first.locator('#reader').waitFor({state:'detached'});
    await first.locator('#adopt').waitFor();
    await select(second);
    assert.deepEqual(failures,[]);
    console.log('Missed notification recovered on the next request. All interface checks passed.');
  }finally{
    await browser?.close();
    await app?.gateway.close();
    fs.rmSync(temp,{recursive:true,force:true});
  }
}
if(require.main===module)run().catch(e=>{
  console.error('Offline interface check failed',e.code||e.name,e.stack.split('\n').filter(l=>l.includes('interface-')).slice(0,3));
  process.exitCode=1;
});
