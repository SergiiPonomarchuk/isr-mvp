'use strict';

// After verify_sandbox_todo.js on a disposable projection. All HTTP traffic intercepted.
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {chromium} = require('playwright');
const {initializeApp, deleteApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');
const {makeSandbox, PROJECT, ORIGIN} = require('../functions/sandbox/operations');

assert.equal(PROJECT, 'demo-isr-sandbox');
assert.equal(process.env.GCLOUD_PROJECT, PROJECT);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18089');
const app = initializeApp({projectId: PROJECT});
const db = getFirestore(app);
let now;
const call = makeSandbox(db, () => now);
const actor = moderator => ({uid: randomUUID(), token: {aud: PROJECT,
  iss: 'https://securetoken.google.com/' + PROJECT, name: moderator ? 'Test owner' : 'Test visitor',
  sandboxModerator: moderator, firebase: {sign_in_provider: 'google.com'}}});
const wait = p => p.waitForFunction(() => !document.querySelector('#topics').disabled);
async function click(p, selector) {
  await p.click(selector);
  await wait(p);
}
async function choose(p, topic) {
  await p.selectOption('#topics', topic);
  await wait(p);
}
async function visitor(browser, user, profile, width) {
  const p = await browser.newPage({viewport: {width, height: 850}, serviceWorkers: 'block'});
  p.setDefaultTimeout(12000);
  p.on('dialog', dialog => {
    if (p.cancelThreshold && dialog.message().startsWith('Support will reach')) {
      p.cancelThreshold = false;
      return dialog.dismiss();
    }
    return dialog.accept();
  });
  await p.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.origin === ORIGIN && ['/','/sandbox.js','/sandbox-mode.js','/sandbox.css','/image/bilim.jpg'].includes(u.pathname))
      return route.fulfill({path: 'prototype/sandbox/' + (u.pathname === '/' ? 'index.html' : u.pathname.slice(1))});
    return route.abort();
  });
  await p.exposeFunction('sandboxTest', async data => {
    try { return {data: await call(user, data)}; }
    catch (e) { return {error: {code: 'functions/' + e.code, message: e.message}}; }
  });
  await p.addInitScript(moderator => {
    const auth = {currentUser: {}, useEmulator() {}, onAuthStateChanged(fn) {
      fn({getIdTokenResult: async () => ({claims: {sandboxModerator: moderator}})});
    }};
    const functions = {useEmulator() {}, httpsCallable: () => async data => {
      const result = await window.sandboxTest(data);
      if (result.error) throw result.error;
      return result;
    }};
    window.firebase = {apps: [], initializeApp: () => ({auth: () => auth, functions: () => functions})};
  }, user.token.sandboxModerator);
  await p.goto(ORIGIN);
  await p.waitForFunction(() => document.querySelector('#sandbox-status').textContent.startsWith('Choose'));
  await p.fill('#search', profile);
  await p.waitForFunction(id => document.querySelector('#profiles').value === id &&
    document.querySelector('#profiles').length === 1 && !document.querySelector('#adopt').disabled, profile);
  await click(p, '#adopt');
  assert.ok(await p.isVisible('#topics'));
  return p;
}

async function main() {
  const leases = await db.collection('sandboxProfileLeases').orderBy('expiresAt', 'desc').limit(1).get();
  now = Math.max(Date.now(), (leases.docs[0]?.get('expiresAt') || 0) + 1);
  const rounds = await db.collection('sandboxRounds').get();
  const source = rounds.docs.find(doc => {
    if (doc.get('revision') || doc.get('followUp')) return false;
    const weights = Object.values(doc.get('weights')).sort((x,y) => y-x);
    const total = weights.reduce((x,y) => x+y);
    return weights[0] < total * .3 && weights[0] + weights[1] > total * .3;
  });
  assert.ok(source);
  const weights = source.get('weights');
  const [one, two] = Object.keys(weights).sort((x,y) => weights[y]-weights[x]);
  const history = db.collection('issues').doc(source.id);
  const before = (await history.get()).data();
  const users = [actor(false), actor(true)];
  const race = await Promise.allSettled(users.map(u => call(u, {command: 'adopt', profileId: one})));
  const winner = race.findIndex(r => r.status === 'fulfilled');
  assert.ok(winner >= 0 && race[1-winner].status === 'rejected');
  assert.equal(race[1-winner].reason.code, 'already-exists');
  await call(users[winner], {command: 'release', leaseId: race[winner].value.leaseId});
  const browser = await chromium.launch({executablePath: process.env.SANDBOX_CHROME, headless: true});
  try {
    const [a, b] = await Promise.all([visitor(browser, users[0], one, 1100), visitor(browser, users[1], two, 390)]);
    await choose(a, source.id);
    await choose(b, source.id);
    await a.click('#follow-up summary');
    await a.fill('#follow-title', 'Accessible crossing');
    await a.fill('#follow-detail', 'Choose a crossing design');
    await a.fill('#follow-options', 'Ramp\nBridge');
    await click(a, '#create-follow button');
    const topic = await a.inputValue('#topics');
    assert.ok(topic.startsWith('follow-'));
    const post = 'Add a handrail ' + randomUUID().slice(0, 8);
    await a.fill('#message-text', post);
    await click(a, '#send-form button');
    await click(b, '#refresh');
    assert.ok(await b.locator('#topics option').evaluateAll((opts, id) =>
      opts.some(o => o.value === id), topic), 'Refresh did not discover the new issue');
    await choose(b, topic);
    await click(b, '#posts button:text("Good")');
    await click(b, '#posts button:text("Reply")');
    await b.fill('#message-text', 'Keep the slope gentle');
    await click(b, '#refresh');
    assert.ok(await b.isVisible('#reply'), 'Refresh detached the draft from its parent');
    await click(b, '#send-form button');
    assert.match(await b.innerText('#posts blockquote'), /Add a handrail/);
    await click(a, '#refresh');
    assert.match(await a.innerText('#posts'), /Good 1/);
    assert.ok(!await a.isVisible('#moderation'));
    await b.click('#moderation summary');
    await b.selectOption('#filter', 'accountUid');
    await b.fill('#filter-value', users[0].uid);
    await click(b, '#audit-form button');
    await click(b, '#records li:has-text("' + post + '") button');
    assert.match(await b.innerText('#records'), /Removed/);
    await click(a, '#refresh');
    assert.doesNotMatch(await a.innerText('#posts'), /Add a handrail/);
    assert.match(await a.innerText('#posts'), /Keep the slope gentle/);
    console.log('Passed race, discovery, discussion, reply, reaction and moderation.');
    const support = async () => {
      await click(a, '#refresh');
      await click(a, '#support');
      assert.match(await a.innerText('#support'), /Withdraw/);
      await click(b, '#refresh');
      const before = await b.innerText('#round-state');
      b.cancelThreshold = true;
      await click(b, '#support');
      assert.equal(b.cancelThreshold, false);
      assert.equal(await b.innerText('#round-state'), before);
      await click(b, '#support');
      await click(a, '#refresh');
    };
    await support();
    assert.match(await a.locator('#topics option:checked').innerText(), /Voting/);
    for (const page of [a,b]) {
      await click(page, '#refresh');
      await page.check('#choices input[value="0"]');
      await click(page, '#cast');
    }
    await support();
    assert.ok(await a.isVisible('#todo'));
    assert.match(await a.innerText('#round-result'), /Winner · Ramp/);
    assert.equal(await a.inputValue('#task-assignee'), one);
    await a.click('#new-task summary');
    await a.fill('#task-step', 'Measure the slope');
    await a.selectOption('#task-assignee', two);
    await click(a, '#task-create button');
    assert.equal(await a.inputValue('#task-assignee'), one, 'New task must default to current profile');
    await click(b, '#refresh');
    await b.fill('#tasks input[type=number]', '65');
    await b.fill('#tasks textarea', 'Draft measurements');
    await click(b, '#tasks button:text("Save progress")');
    await click(a, '#refresh');
    assert.match(await a.innerText('#tasks'), /65%/);
    await b.click('#tasks details summary');
    await b.selectOption('#tasks details select', one);
    await click(b, '#tasks button:text("Transfer")');
    assert.equal(await b.locator('#tasks textarea').count(), 0);
    await click(a, '#refresh');
    assert.equal(await a.inputValue('#tasks textarea'), 'Draft measurements');
    await click(a, '#tasks button:text("Mark complete")');
    await click(b, '#refresh');
    assert.match(await b.innerText('#todo-summary'), /1 of 1/);
    await click(a, '#tasks button:text("Reopen task")');
    assert.match(await a.innerText('#todo-summary'), /0 of 1/);
    assert.match(await a.innerText('#round-result'), /Winner · Ramp/);
    await click(a, '#tasks button:text("Mark complete")');
    await click(a, '#refresh');
    assert.match(await a.innerText('#todo-summary'), /1 of 1/);
    for (const p of [a,b]) {
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await click(p, '#release');
      assert.equal(await p.locator('#tasks article').count(), 0);
    }
    const events = await db.collection('sandboxActivity').where('topicId', '==', topic).get();
    assert.ok(events.size >= 12);
    for (const event of events.docs) {
      const user = users[event.get('profileId') === one ? 0 : 1];
      assert.equal(event.get('accountUid'), user.uid);
      assert.equal(event.get('displayName'), user.token.name);
    }
    assert.deepEqual((await history.get()).data(), before);
    console.log('Passed 30% start and finish, winning ballot, assignment, progress, completion and release.');
  } finally {
    await browser.close();
  }
}
main().catch(e => {
  console.error(e.name, e.code || '', e.stack.split('\n').filter(l => l.includes(' at ')).slice(0,3));
  process.exitCode = 1;
}).finally(() => deleteApp(app));
