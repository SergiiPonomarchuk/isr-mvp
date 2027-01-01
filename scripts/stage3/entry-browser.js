'use strict';
// Run headless Chrome entirely through interception on a reserved invalid
// domain. No DNS resolution, listening sockets, service workers or exports.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {fixture, withAssets} = require('./entry-fixture');
const {target: {origin}} = require('./identity-contract');

async function run() {
  const trial = fixture(withAssets());
  let browser;
  try {
    const guest = trial.visitor();
    browser = await chromium.launch({executablePath: process.env.STAGE_CHROME,
      args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND']});
    const failures = [];
    // Playwright's serviceWorkers block shim reads navigator.serviceWorker
    // inside the opaque frame. Use worker-src 'none' and audit registrations.
    const context = await browser.newContext();
    context.on('serviceworker', () => failures.push('service worker'));
    context.setDefaultTimeout(10000);
    await context.clock.install({time: trial.clock()});
    await context.addInitScript(() => {
      if (window === parent) return;
      const audit = window.audit = {received: 0, leak: false};
      addEventListener('message', event => {
        if (event.source !== parent) return;
        audit.received++;
        if (/synthetic-(account|edge)|Synthetic operator|__Host-bilim|"(csrf|scope|proof|nonce|sessionId|leaseId|view|token|accountUid)"\s*:|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}/i.test(JSON.stringify(event.data)))
          audit.leak = true;
      });
    });
    const tabs = [await context.newPage(), await context.newPage()];
    const [a, b] = tabs;
    for (const page of tabs) {
      page.on('pageerror', err => failures.push([err.name, /service.?worker/i.test(err.message) ? 'service-worker access' : 'other']));
      page.on('console', m => {
        if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) failures.push('CSP');
      });
    }
    let dropped = false, dropLogin = false;
    await context.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url());
      if (url.origin !== origin) {
        failures.push('unexpected host');
        return route.abort();
      }
      const page = req.frame().page(), top = req.frame() === page.mainFrame();
      if (!top && url.pathname !== '/frame') failures.push('frame request');
      const worker = tabs.indexOf(page);
      const response = await guest.request(worker, {
        origin: url.origin, path: url.pathname + url.search, method: req.method(), top,
        frameNavigation: req.isNavigationRequest() && req.frame().parentFrame() === page.mainFrame(),
        headers: {...await req.allHeaders(), host: url.host}, raw: req.postData() || ''
      });
      if (url.pathname === '/session/login' && dropLogin) {
        dropLogin = false;
        dropped = true;
        return route.abort();
      }
      if (response.headers['content-type']?.startsWith('text/html') &&
          !response.headers['content-security-policy']?.includes("worker-src 'none'"))
        failures.push('missing worker restriction');
      await route.fulfill(response);
    });
    const frame = page => page.frameLocator('#reader');
    const control = page => page.locator('#continue');
    async function shell(page) {
      await control(page).waitFor();
      assert(await control(page).isDisabled());
      assert.equal(await page.locator('#profiles,#reader').count(), 0);
    }
    async function login(page) {
      await shell(page);
      await page.locator('#consent').check();
      await control(page).click();
    }
    async function check(page, owner) {
      const dashboard = frame(page);
      await dashboard.locator('#sandbox-refresh').waitFor();
      assert.equal(await dashboard.locator('.menu-user-name').innerText(), 'Bilim Example');
      assert.equal(await dashboard.locator('#menu a').filter({hasText: 'Moderation'}).count(), owner ? 1 : 0);
      assert.equal(await page.locator('#reader').getAttribute('sandbox'), 'allow-scripts');
      assert(await dashboard.locator('body').evaluate(() => {
        const blocked = read => { try { read(); return false; } catch (e) { return e.name === 'SecurityError'; } };
        return self.origin === 'null' && audit.received > 0 && !audit.leak && !window.readerSession &&
          blocked(() => parent.document) && blocked(() => document.cookie) && blocked(() => localStorage.length);
      }));
      assert(await page.evaluate(async () => !document.cookie && !localStorage.length &&
        !sessionStorage.length && !window.name && !(await indexedDB.databases()).length &&
        !(await caches.keys()).length && !(await navigator.serviceWorker.getRegistrations()).length));
    }
    const both = fn => Promise.all(tabs.map(page => fn(page)));
    const picker = page => page.locator('#profiles option[value="4186"]').waitFor({state: 'attached'});
    const refresh = page => frame(page).locator('#sandbox-refresh').click();
    const adopted = () => trial.operations.filter(x => x.command === 'adopt').length;

    await both(page => page.goto(origin + '/'));
    await login(a);
    await a.getByText(/Access pending/).waitFor();
    await both(shell);
    assert.equal((await context.cookies(origin)).length, 0);
    assert.equal(trial.operations.length, 0);
    guest.grant('owner');
    dropLogin = true;
    await login(a);
    await a.getByText('Sandbox access unavailable.').waitFor();
    assert(dropped);
    await both(shell);
    assert.equal(trial.operations.length, 0);
    console.log('Pending and dropped login disclosed no directory');
    await login(b);
    await picker(b);
    await a.reload();
    await picker(a);
    const cookies = await context.cookies(origin);
    assert.equal(cookies.length, 1);
    const [c] = cookies;
    assert(c.name.startsWith('__Host-bilim-') && c.httpOnly && c.secure &&
      c.sameSite === 'Strict' && c.path === '/' && c.domain === 'bilim.invalid');
    await a.locator('#profiles').selectOption('4186');
    await a.locator('#adopt').click();
    await both(page => check(page, true));
    await b.reload();
    await check(b, true);
    assert.equal(adopted(), 1);
    console.log('Two worker threads and two tabs shared one adoption, including reload');

    trial.advance(900000);
    await context.clock.fastForward(905000);
    await both(shell);
    await login(a);
    await check(a, true);
    await b.reload();
    await check(b, true);
    assert.equal(adopted(), 1);
    guest.grant('participant');
    await refresh(b);
    await both(shell);
    await login(b);
    await check(b, false);
    await a.reload();
    await check(a, false);
    assert.equal(adopted(), 1);
    console.log('Expiry and role change required fresh login, retained the adoption and removed Moderation');

    await frame(b).locator('#menu-button').click();
    await frame(b).locator('#logout-link').click();
    await both(shell);
    assert.equal((await context.cookies(origin)).length, 0);
    await login(a);
    await picker(a);
    await b.reload();
    await picker(b);
    guest.grant(null);
    await a.reload();
    await shell(a);
    await b.reload();
    await shell(b);
    await login(b);
    await b.getByText('Sandbox access unavailable.').waitFor();
    assert.deepEqual([...new Set(trial.operations.filter(x => x.command === 'dashboard')
      .map(x => x.worker))].sort(), [0, 1]);
    if (failures.length) console.log('Browser failure types', failures);
    assert.deepEqual(failures, []);
    console.log('Cross-tab logout, profile release, withdrawal and isolation checks passed');
  } finally {
    await browser?.close();
    await trial.close();
  }
}

if (require.main === module) run().catch(error => {
  console.error('Offline interface failed', error.name, error.code,
    error.stack.split('\n').filter(line => line.includes('entry-')).slice(0, 3));
  process.exitCode = 1;
});
