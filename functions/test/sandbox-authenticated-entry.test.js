'use strict';

// CI installs dependencies under functions. Stage scripts and worker threads
// must resolve the same modules as the other offline access rehearsals.
const paths = require('node:path');
process.env.NODE_PATH = [paths.resolve(__dirname, '../node_modules'), process.env.NODE_PATH]
  .filter(Boolean).join(paths.delimiter);
require('node:module').Module._initPaths();

const test = require('node:test');
const assert = require('node:assert/strict');
const {target: {origin}} = require('../../scripts/stage3/identity-contract');
const {fixture, withAssets} = require('../../scripts/stage3/entry-fixture');
const {routes} = require('../../scripts/stage3/build');
const {commands} = require('../../scripts/stage2/service');
const assets = withAssets();
const path = '/session/';
const host = new URL(origin).host;
const get = (url, cookie = '') => ({origin, method: 'GET', path: url,
  headers: {host, cookie}, top: url !== '/frame', frameNavigation: url === '/frame'});
const post = (url, data, headers = {}) => ({origin, method: 'POST', path: url, top: true,
  headers: {host, origin, 'content-type': 'application/json', ...headers}, raw: JSON.stringify(data)});
const body = r => JSON.parse(r.body);
const challenge = () => post(path + 'challenge', {consent: true});
const exchange = nonce => post(path + 'login', {nonce});
const bootstrap = cookie => post(path + 'context', {}, {cookie});
const trial = fixture(assets);
test.after(() => trial.close());

function client() {
  const visitor = trial.visitor(), send = visitor.request;
  let headers;
  const begin = async () => body(await send(0, challenge())).nonce;
  const login = async (role = 'participant') => {
    const pending = await send(1, exchange(await begin()));
    assert.equal(pending.status, 202);
    assert.deepEqual(body(pending), {pending: true});
    assert(!pending.headers['set-cookie']);
    visitor.grant(role);
    return resume();
  };
  async function resume() {
    const reply = await send(1, exchange(await begin()));
    assert.equal(reply.status, 200);
    const cookie = reply.headers['set-cookie'].split(';')[0];
    const context = body(await send(0, bootstrap(cookie)));
    assert(context.csrf && context.scope);
    headers = {cookie, 'x-sandbox-csrf': context.csrf};
    headers['x-sandbox-view'] = body(await call('identify')).view;
    assert(headers['x-sandbox-view']);
    return headers;
  }
  const call = (command, data = {}, index = 0, hooks) =>
    send(index, post('/reader', {command, ...data}, headers), hooks);
  async function adopt() {
    const reply = await call('adopt', {profileId: '4186'});
    assert.equal(reply.status, 200);
    return {leaseId: body(reply).leaseId};
  }
  return {...visitor, begin, resume, login, call, adopt, get headers() { return headers; }};
}

test('edge gate precedes consent. No account details on pending, foreign or replayed exchanges', async () => {
  const c = client();
  c.account.edgeEnabled = false;
  assert.equal((await c.request(0, get('/'))).status, 403);
  assert.equal((await c.request(1, challenge())).status, 403);
  c.account.edgeEnabled = true;
  const shell = await c.request(0, get('/'));
  assert.match(shell.body, /id="consent"/);
  assert.doesNotMatch(shell.body, /id="profiles"|synthetic-edge|synthetic-account/);
  const another = c.anotherBrowser();
  const nonce = await c.begin();
  assert.equal((await another(1, exchange(nonce))).status, 401);
  assert.equal((await c.request(0, exchange(nonce))).status, 401);
  const r = exchange(await c.begin());
  const pair = await Promise.all([0, 1].map(i => c.request(i, r)));
  assert.deepEqual(pair.map(v => v.status).sort(), [202, 401]);
  assert.equal((await c.request(0, get('/picker.js'))).status, 403);
  c.grant('owner');
  c.account.loginUid = 'synthetic-foreign';
  assert.equal((await c.request(1, exchange(await c.begin()))).status, 401);
  c.account.loginUid = c.account.uid;
  const fresh = exchange(await c.begin());
  const attempts = await Promise.all([0, 1].map(i => c.request(i, fresh)));
  assert.deepEqual(attempts.map(v => v.status).sort(), [200, 401]);
  const cookie = attempts.find(v => v.status === 200).headers['set-cookie'].split(';')[0];
  assert.equal((await another(0, bootstrap(cookie))).status, 401);
  assert.equal((await c.request(1, bootstrap(cookie))).status, 200);
});

test('all 25 original routes require a current pair, including self-contained frame and picker', async () => {
  assert.equal(assets.size, 25);
  const c = client();
  async function closed(cookie) {
    for (const [i, route] of routes.entries()) {
      const r = await c.request(i % 2, get(route, cookie));
      assert.equal(r.status, route === '/' ? 200 : 403);
      if (route === '/') assert.match(r.body, /id="consent"/);
      else assert.deepEqual(body(r), {});
    }
  }
  await closed();
  const {cookie} = await c.login();
  for (const [i, route] of routes.entries()) {
    const r = await c.request(i % 2, get(route, cookie));
    assert.equal(r.status, 200, route);
    assert.equal(r.headers['cache-control'], 'no-store');
    if (route === '/frame') {
      const scripts = [...r.body.matchAll(/data:text\/javascript;base64,([^"]+)/g)];
      assert.equal(scripts.length, 16);
      assert.match(r.headers['content-security-policy'], /connect-src 'none'/);
      assert.notEqual(r.headers['content-security-policy'],
        (await c.request(1, get(route, cookie))).headers['content-security-policy']);
      for (const script of scripts)
        assert.doesNotMatch(Buffer.from(script[1], 'base64').toString(), /127\.0\.0\.1|demo-isr-sandbox/);
    } else if (route === '/session.js') {
      assert.match(r.body, /X-Sandbox-CSRF/);
      assert.match(r.body, /sandbox-stage6d-.*scope/);
    } else assert.deepEqual(Buffer.from(r.body), assets.get(route), route);
  }
  assert.equal((await c.request(1, {...get('/frame', cookie), frameNavigation: false})).status, 403);
  assert.equal((await c.request(1, get('/unknown', cookie))).status, 403);
  c.grant(null);
  await closed(cookie);
});

test('reject untrusted transport, malformed JSON, extra fields, stale views and role injection', async () => {
  const c = client(), headers = await c.login();
  const query = post('/reader', {command: 'session'}, headers);
  for (const patch of [{host: 'other.invalid'}, {origin: 'http://bilim.invalid'},
    {'content-type': 'text/plain'}, {'x-forwarded-host': host}, {'x-goog-authenticated-user-email': 'untrusted'},
    {forwarded: 'untrusted'}, {'x-sandbox-csrf': 'wrong'}]) {
    assert.equal((await c.request(0, {...query, headers: {...query.headers, ...patch}})).status, 403);
  }
  assert.equal((await c.request(1, {...query, top: false})).status, 403);
  assert.equal((await c.request(1, {...query, raw: '[]'})).status, 400);
  assert.equal((await c.request(1, {...query, raw: '{'})).status, 400);
  assert.equal((await c.request(1, {...query, raw: 'x'.repeat(65537)})).status, 413);
  assert.equal((await c.request(1, post('/reader', {command: 'session'},
    {...headers, 'x-sandbox-view': 'stale'}))).status, 401);
  assert.equal((await c.request(1, bootstrap(headers.cookie + '; ' + headers.cookie))).status, 401);
  for (const [url, data] of [['login', {nonce: 'x', uid: 'guest'}], ['context', {scope: 'x'}],
    ['challenge', {consent: false}], ['challenge', {consent: true, role: 'owner'}]]) {
    assert.equal((await c.request(0, post(path + url, data, headers))).status, 403);
  }
  for (const command of ['enter', 'constructor', 'unlisted']) assert.equal((await c.call(command)).status, 403);
  for (const key of ['owner', 'actor', 'project', 'clock', 'role', 'grant', 'budget', 'path'])
    assert.equal((await c.call('profiles', {[key]: true})).status, 403);
  assert.equal((await c.call('exit', {uid: 'x'})).status, 403);
  assert.equal((await c.call('session')).status, 200);
});

test('35 commands by four explicit grants across two workers give 126 admissions and 14 role denials', async () => {
  let decisions = 0, admitted = 0;
  for (const [grant, expected] of [['participant', 28], ['reviewer', 30], ['owner', 33], ['owner+reviewer', 35]]) {
    const c = client();
    await c.login(grant);
    const lease = await c.adopt();
    const cases = Object.entries(commands).flatMap(([role, list]) => list.map(command => ({role, command})));
    cases.sort((a, b) => Number(a.command === 'release') - Number(b.command === 'release'));
    let count = 0;
    for (const {role, command} of cases) {
      const allowed = role === 'participant' || role === 'visitor' || grant.split('+').includes(role);
      const data = role === 'visitor' && !['renew', 'release'].includes(command) ? {} : {...lease};
      if (command === 'adopt') data.profileId = '4186';
      if (command === 'post') data.topicId = 'member';
      if (command === 'createFollowUp') data.options = [];
      if (command === 'propose') data.proposal = {};
      const worker = decisions++ % 2, before = trial.operations.length;
      const r = await c.call(command, data, worker);
      assert.equal(r.status, allowed ? 200 : 403, grant + ' ' + command);
      assert.deepEqual(trial.operations.slice(before), allowed ? [{worker, command}] : []);
      assert.doesNotMatch(r.body, /synthetic-account|synthetic-edge|Synthetic operator|accountUid|__Host-bilim/);
      if (allowed) count++;
    }
    assert.equal(count, expected);
    admitted += count;
    assert.equal((await c.call('dashboard', lease)).status, 401);
  }
  assert.deepEqual([decisions, admitted, decisions - admitted], [140, 126, 14]);
});

test('entry privileges do not bypass lease, membership, voting support or reviewer independence', async () => {
  const c = client(), second = client();
  await c.login('owner+reviewer');
  await second.login();
  assert.equal((await c.call('dashboard')).status, 401);
  const lease = await c.adopt(), before = trial.operations.length;
  assert.equal((await second.call('adopt', {profileId: '4186'}, 1)).status, 409);
  assert.equal((await second.call('dashboard', lease, 1)).status, 401);
  assert.equal((await c.call('post', {...lease, topicId: 'not-member'})).status, 403);
  assert.equal((await c.call('joinMr1', {...lease, topicId: 'supported'})).status, 403);
  assert.equal((await c.call('reviewContribution', {...lease, taskId: 'own-task'})).status, 403);
  assert.equal(trial.operations.length, before);
  assert.equal((await c.call('joinMr1', {...lease, topicId: 'open'})).status, 200);
  assert.equal((await c.call('exit')).status, 200);
});

test('changed grant at commit and revoked account at disclosure stop private work', async () => {
  const c = client();
  await c.login('owner');
  const lease = await c.adopt(), before = trial.operations.length;
  const reply = await c.call('post', {...lease, topicId: 'member'}, 0, {
    beforeCommit: () => c.grant('participant')
  });
  assert.equal(reply.status, 401);
  assert.equal(trial.operations.length, before);
  await c.resume();
  assert.equal((await c.call('exportAudit', lease)).status, 403);
  await c.call('session');
  const stale = await c.call('dashboard', lease, 1, {
    beforeDisclosure: () => { c.account.status.revoked = true; }
  });
  assert.equal(stale.status, 401);
  assert.deepEqual(body(stale), {});
  c.account.status.revoked = false;
  assert.equal((await c.call('session')).status, 401);
  await c.resume();
  assert.equal((await c.call('release', lease)).status, 200);
});

test('exit on the second worker blocks a delayed dashboard and cannot clear a later login', async () => {
  const c = client(), first = await c.login();
  const lease = await c.adopt();
  let exit;
  const result = await c.call('dashboard', lease, 0, {
    beforeDisclosure: async () => { exit = await c.call('exit', {}, 1); }
  });
  assert.equal(result.status, 401);
  assert.deepEqual(body(result), {});
  assert.equal(exit.status, 200);
  const again = await c.resume();
  assert.equal(body(await c.call('session')).adoption, null);
  trial.advance(900000);
  const expiry = await c.request(0, get('/', again.cookie));
  assert.match(expiry.body, /id="consent"/);
  const fresh = await c.resume();
  for (const [response, old] of [[exit, first], [expiry, again]]) {
    assert.equal(response.headers['set-cookie'].split('=')[0], old.cookie.split('=')[0]);
    assert.notEqual(response.headers['set-cookie'].split('=')[0], fresh.cookie.split('=')[0]);
    assert.match(response.headers['set-cookie'], /Max-Age=0/);
    assert.equal((await c.request(1, bootstrap(old.cookie))).status, 401);
    assert.equal((await c.request(0, bootstrap(old.cookie + '; ' + fresh.cookie))).status, 200);
    const mixed = await c.request(1, post('/reader', {command: 'session'}, {...old, cookie: fresh.cookie}));
    assert.equal(mixed.status, 403);
    assert.equal(mixed.headers['x-sandbox-reset'], '1');
  }
  assert.equal((await c.call('session')).status, 200);
});

test('deny a protected frame if permission changes during delivery and sign out even on release failure', async () => {
  const c = client(), headers = await c.login();
  const lease = await c.adopt();
  const stale = await c.request(1, get('/frame', headers.cookie), {
    beforeDisclosure: () => c.grant('reviewer')
  });
  assert.equal(stale.status, 401);
  assert.deepEqual(body(stale), {});
  const current = await c.resume();
  assert.equal(body(await c.call('session')).adoption.leaseId, lease.leaseId);
  trial.simulateReleaseFailure(true);
  try {
    assert.equal((await c.call('exit', {}, 1)).status, 200);
    assert.equal((await c.request(0, bootstrap(current.cookie))).status, 401);
    assert.equal((await c.request(0, get('/frame', current.cookie))).status, 403);
    trial.advance(1800000);
    await c.resume();
    assert.equal(body(await c.call('session')).adoption, null);
  } finally {
    trial.simulateReleaseFailure(false);
  }
});
