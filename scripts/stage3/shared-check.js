'use strict';
// Two separate Node processes on a disposable Firestore instance. All
// control messages (including barriers) travel over private test IPC.
const assert = require('node:assert/strict');
const {isDeepStrictEqual: same} = require('node:util');
const {randomUUID: id} = require('node:crypto');
const {fork} = require('node:child_process');
const {once} = require('node:events');
const {initializeApp, deleteApp} = require('firebase-admin/app');
const {getFirestore, Query} = require('firebase-admin/firestore');
const {target, consent} = require('./identity-contract');
const {sharedEntry} = require('./shared-entry');
const {pairedId, day, guard} = require('./cohort-runtime');
const {PROJECT} = require('../../functions/sandbox/operations');
const {pinned, review, verifyMembers, basis, cases, inputFor, expected} = require('./population');
const {combined, populationHash} = require('./projection');

const initial = Date.parse('2031-01-02T12:00:00Z');
const zero = () => [0, 0, 0];
const sum = (x, y) => x.map((v, i) => v + y[i]);
const delta = (x, y) => x.map((v, i) => v - y[i]);
const fresh = () => ({closed: false, used: zero()});
const origin = target.origin, host = new URL(origin).host;
const label = name => 'synthetic-' + name;
const grant = name => ({
  uid: label(name), name: 'Synthetic visitor', subject: label('edge-' + name), notice: consent,
  owner: false, reviewer: false, state: 'active', enabled: true, invited: true, epoch: 1,
  revoked: false, disabled: false, validAfter: 0, after: initial - 10000
});

// In addition to the existing sandbox guard, refuse any other network
// destination during this rehearsal, including accidental SDK fallback.
function restrictConnections() {
  const socket = require('node:net').Socket.prototype;
  const connect = socket.connect;
  let refused = 0;
  socket.connect = function(...args) {
    const options = Array.isArray(args[0]) ? args[0][0] : args[0];
    const [port, hostname] = typeof options === 'object' ?
      [options.port, options.host] : args;
    if (Number(port) !== 18169 || hostname !== '127.0.0.1') {
      if (!refused) console.log('Blocked connection', Number(port),
        /metadata|169\.254\.169\.254/.test(hostname) ? 'metadata' : 'other');
      refused++;
      throw Error('Unexpected outbound connection');
    }
    return connect.apply(this, args);
  };
  return () => refused;
}

async function serve(db, refused) {
  const meter = require('./worker-observer').observe(db, Query);
  let now = initial, block, resume;
  const site = sharedEntry(db, () => now, async stage => {
    if (stage !== block) return;
    block = null;
    await new Promise(done => { resume = done; process.send({paused: true}); });
  });
  process.on('message', async msg => {
    if (msg.resume) return resume();
    try {
      now = msg.now;
      block = msg.block;
      if (msg.stats) return process.send({totals: meter.totals, refused: refused()});
      if (msg.cleanup) return process.send({removed: await site.cleanup()});
      const response = await site.request(msg.trusted, msg.req);
      process.send(response);
    } catch (error) {
      process.send({fault: error.name});
    }
  });
  process.send({ready: true});
  await once(process, 'disconnect');
  meter.close();
}

async function worker() {
  const env = {METADATA_SERVER_DETECTION: 'none', GCLOUD_PROJECT: PROJECT, FIRESTORE_EMULATOR_HOST: '127.0.0.1:18169'};
  for (const k of ['NODE_PATH', 'TEMP', 'TMP', 'SystemRoot'])
    if (process.env[k]) env[k] = process.env[k];
  const p = fork(__filename, ['--worker'], {env, windowsHide: true, stdio: ['ignore','inherit','ignore','ipc']});
  const receive = () => new Promise((resolve, reject) => {
    const fail = () => { detach(); reject(Error('Isolated worker unavailable')); };
    const ok = value => { detach(); value.fault ? fail() : resolve(value); };
    const timer = setTimeout(fail, 120000);
    function detach() {
      clearTimeout(timer);
      p.off('exit', fail);
      p.off('message', ok);
    }
    p.once('exit', fail);
    p.once('message', ok);
  });
  assert((await receive()).ready);
  return {
    async send(message) {
      const pending = receive();
      p.send(message);
      return pending;
    },
    async close() {
      if (p.exitCode !== null || p.signalCode) return;
      const stopped = once(p, 'exit');
      p.disconnect();
      await stopped;
    }
  };
}

async function run(db, workers) {
  guard(db);
  const ledger = db.collection('sandboxCohortBudgets').doc(pairedId + '-' + day(initial));
  const marker = db.collection('sandboxPopulationTests').doc(pairedId);
  const access = name => db.collection('sandboxAccess').doc(label(name));
  const people = await db.collection('users').where('sandboxEligible', '==', true).select(...combined).get();
  assert.equal(people.size, 9150);
  assert.equal(populationHash(people.docs.map(d => d.data())), pinned);
  assert.equal((await db.collection('sandboxRoster').get()).size, 92);
  assert((await db.collection('user_vectors').limit(1).get()).empty);
  assert(!(await marker.get()).exists, 'Start with a fresh disposable cohort');
  const setup = db.batch().create(marker, {version: pinned}).create(ledger, fresh());
  for (const name of ['a', 'b', 'limited']) setup.create(access(name), grant(name));
  await setup.commit();
  console.log('Verified generation, 9150 profiles, 92 chunks, no provider vectors');
  workers.push(await worker());
  workers.push(await worker());
  let now = initial, past = zero();
  const send = (index, msg) => workers[index].send({...msg, now});
  async function usage() {
    const stats = await Promise.all([0, 1].map(i => send(i, {stats: true})));
    assert(stats.every(s => s.refused === 0));
    return sum(past, sum(stats[0].totals, stats[1].totals));
  }
  async function exact(phase) {
    const observed = await usage();
    const used = (await ledger.get()).get('used');
    console.log(phase, 'ledger', used, 'SDK', observed);
    assert.deepEqual(used, observed);
  }
  const expect = (r, code, step) => {
    assert.equal(r.status, code, step + ' expected ' + code + ', received ' + r.status);
    return r.value;
  };
  function user(name) {
    let headers = {}, cookie;
    const context = id(), pair = grant(name), uid = pair.uid;
    function request(i, path, data, block, patch = {}) {
      const seconds = Math.floor(now / 1000);
      const valid = {verified: true, iat: seconds, exp: seconds + 3600};
      const trusted = {context, uid, cookie,
        iap: {...valid, iss: target.iapIssuer, aud: target.iapAudience, sub: pair.subject},
        proof: {...valid, iss: target.authIssuer, aud: target.authAudience, uid, jti: id(),
          name: pair.name, provider: 'google.com', auth_time: seconds, disabled: false, revoked: false},
        ...patch};
      const req = {origin, method: 'POST', top: true, path, raw: JSON.stringify(data),
        headers: {host, origin, 'content-type': 'application/json', ...headers}};
      return send(i, {trusted, req, block});
    }
    const challenge = i => request(i, '/session/challenge', {consent: true});
    const exchange = (i, nonce) => request(i, '/session/login', {nonce});
    const call = (i, command, data = {}, block) => request(i, '/reader', {command, ...data}, block);
    async function start(r) {
      expect(r, 200, 'Login');
      cookie = r.cookie;
      const c = expect(await request(1, '/session/context', {}), 200, 'Context');
      headers = {'x-sandbox-csrf': c.csrf};
      const identity = expect(await call(0, 'identify'), 200, 'Identify');
      headers['x-sandbox-view'] = identity.view;
    }
    async function login() {
      const {nonce} = expect(await challenge(0), 200, 'Challenge');
      await start(await exchange(1, nonce));
    }
    return {call, challenge, exchange, start, login, request, get cookie() { return cookie; }};
  }
  const a = user('a'), b = user('b'), limited = user('limited');
  const nonce = expect(await a.challenge(0), 200, 'First challenge').nonce;
  const outcomes = await Promise.all([a.exchange(0, nonce), a.exchange(1, nonce)]);
  assert.deepEqual(outcomes.map(r => r.status).sort(), [200, 401]);
  await a.start(outcomes.find(r => r.status === 200));
  await b.login();
  expect(await b.request(0, '/session/context', {}, null, {cookie: a.cookie}), 401, 'Wrong pair');
  expect(await a.call(1, 'profiles', {project: PROJECT}), 403, 'Client project');
  expect(await a.call(0, 'exportAudit'), 403, 'Owner route');
  for (let i = 0; i < 6; i++) expect(await limited.challenge(i % 2), 200, 'Limited challenge');
  expect(await limited.challenge(1), 429, 'Seventh challenge');
  await exact('Sessions and shared admission');

  const pair = [a, b];
  const adopt = (v, i, profileId, block) => v.call(i, 'adopt', {profileId}, block);
  const answers = await Promise.all(pair.map((v, i) => adopt(v, i, '4186')));
  assert.deepEqual(answers.map(r => r.status).sort(), [200, 409]);
  const winner = answers.findIndex(r => r.status === 200);
  const owner = pair[winner], other = pair[1 - winner];
  const lease = answers[winner].value.leaseId;
  const resumed = expect(await owner.call(1 - winner, 'session'), 200, 'Other worker');
  assert(resumed.adoption.leaseId === lease);
  expect(await other.call(0, 'renew', {leaseId: lease}), 403, 'Foreign lease');
  expect(await owner.call(1, 'release', {leaseId: lease}), 200, 'Release');
  // Rebuild worker 1 from scratch, keeping its observed tally separately.
  const retired = await send(1, {stats: true});
  assert.equal(retired.refused, 0);
  await workers[1].close();
  workers[1] = await worker();
  past = retired.totals;
  assert.equal(expect(await owner.call(1, 'session'), 200, 'Worker restart').adoption, null);
  await exact('Adoption and restart');

  const pause = async (pending, action) => {
    assert((await pending).paused, 'Expected private operation barrier');
    let reply;
    try { await action(); } finally { reply = await send(0, {resume: true}); }
    return reply;
  };
  const revoked = await pause(adopt(a, 0, '4186', 'operation'),
    () => access('a').update({epoch: 2, enabled: false}));
  expect(revoked, 403, 'Revoked before commit');
  assert(!(await db.doc('sandboxProfileLeases/4186').get()).exists);
  await access('a').update({epoch: 3, enabled: true, after: now});
  now += 2000;
  expect(await a.call(1, 'session'), 401, 'Old invitation');
  await a.login();
  const result = await pause(a.call(0, 'session', {}, 'disclosure'),
    () => access('a').update({revoked: true}));
  expect(result, 401, 'Withheld result');
  assert(!result.value);
  await access('a').update({revoked: false, epoch: 4, after: now});
  now += 2000;
  await a.login();
  const stale = await pause(a.call(0, 'session', {}, 'disclosure'), async () => {
    expect(await a.call(1, 'exit'), 200, 'Exit');
  });
  expect(stale, 401, 'Concurrent exit');
  expect(await a.call(1, 'session'), 401, 'Session invalidation');
  await a.login();
  await marker.update({version: 'changed'});
  expect(await a.call(1, 'profiles', {directory: true}), 401, 'Generation change');
  await marker.update({version: pinned});
  await exact('Revocation, logout and generation gates');

  const author = expect(await adopt(a, 0, '4186'), 200, 'Author adoption');
  await parity(db, a, b, author.leaseId, expect, now);
  await exact('Membership, ISR and Join');

  // Withdraw the second account while its session result is in flight.
  // The administrator is separate from the measured participant traffic.
  const {withdrawPaired} = require('./withdraw-access');
  const withdraw = () => withdrawPaired(db, label('b'), 1);
  const former = expect(await adopt(b, 1, '3976'), 200, 'Withdrawal lease');
  const lost = await pause(b.call(0, 'session', {}, 'disclosure'), async () => {
    assert.deepEqual(await withdraw(), {changed: true, outcome: 'released'});
  });
  expect(lost, 401, 'Withdrawal before disclosure');
  assert(!lost.value);
  expect(await b.call(1, 'renew', {leaseId: former.leaseId}), 401, 'Withdrawn lease');
  now += 61000;
  await limited.login();
  const successor = expect(await adopt(limited, 0, '3976'), 200, 'Reassigned');
  assert.notEqual(successor.leaseId, former.leaseId);
  assert.equal((await withdraw()).changed, false);
  const resumedLease = expect(await limited.call(1, 'session'), 200, 'Retained after repeated withdrawal');
  assert(resumedLease.adoption.leaseId === successor.leaseId);
  expect(await limited.call(0, 'release', {leaseId: successor.leaseId}), 200, 'Successor release');
  await exact('Withdrawal and reassignment');

  // An intentionally unacknowledged reservation stays fully charged.
  // Retire this worker at the barrier so it cannot settle or replay.
  const before = (await ledger.get()).get('used');
  const halted = await a.call(0, 'profiles', {directory: true}, 'reserved');
  assert(halted.paused);
  const outstanding = (await ledger.get()).get('used');
  assert(outstanding[0] > before[0]);
  await workers[0].close();
  workers[0] = await worker();
  expect(await a.call(0, 'session'), 200, 'Session after interruption');
  const after = (await ledger.get()).get('used');
  assert(after[0] > outstanding[0]);
  console.log('Interrupted reservation retained', delta(outstanding, before));

  // The operator moves a disposable ledger close to its ordinary limit.
  // Only one of two 18-read reservations can fit. Recovery still fits.
  await ledger.update({used: [39768, after[1], after[2]]});
  const racing = await Promise.all([0, 1].map(i => a.request(i, '/session/context', {}, 'reserved')));
  assert.equal(racing.filter(r => r.paused).length, 1);
  const index = racing.findIndex(r => r.paused);
  expect(racing[1 - index], 429, 'Excess reservation');
  expect(await send(index, {resume: true}), 200, 'Admitted reservation');
  const charged = (await ledger.get()).get('used');
  assert(charged[0] > 39768 && charged[0] <= 39800);
  // At a tighter boundary admission fits, but final disclosure cannot.
  await ledger.update({used: [39782, charged[1], charged[2]]});
  const withheld = await a.request(0, '/session/context', {});
  expect(withheld, 429, 'Insufficient disclosure headroom');
  assert(!withheld.value);
  await ledger.update({closed: true});
  expect(await a.call(1, 'profiles'), 429, 'Closed');
  expect(await a.call(0, 'release', {leaseId: author.leaseId}), 200, 'Recovery release');
  expect(await a.call(1, 'exit'), 200, 'Recovery sign-out');
  const final = (await ledger.get()).get('used');
  assert(final[0] <= 40000);
  console.log('Pressure and recovery ledger', final);
  now += 3700000;
  await ledger.update({used: after, closed: false});
  expect(await limited.call(0, 'session'), 401, 'Expired');
  const prior = await usage();
  const cleanupBefore = (await ledger.get()).get('used');
  let removed = 0;
  for (let n = 0; n < 5; n++) {
    const page = await send(n % 2, {cleanup: true});
    removed += page.removed;
    if (!page.removed) break;
  }
  assert(removed > 0);
  for (const table of ['sandboxEntrySessions','sandboxLoginChallenges','sandboxLoginStarts','sandboxLoginProofs'])
    assert((await db.collection(table).limit(1).get()).empty);
  assert((await send(0, {cleanup: true})).removed === 0);
  const cleanupSpent = delta((await ledger.get()).get('used'), cleanupBefore);
  assert.deepEqual(cleanupSpent, delta(await usage(), prior));
  console.log('Cleanup ledger and SDK', cleanupSpent);
  console.log('Bounded cleanup removed', removed, 'records. No external connections.');
}

async function parity(db, author, guest, leaseId, expect, now) {
  const {score} = require('../stage2/mr1-matching');
  const C = require('../../functions/sandbox/contribution');
  const {joining} = require('../../functions/mr1-engine');
  const {flat} = require('../../functions/mr1-service');
  const offline = require('../../functions/sandbox/mr1-offline');
  const stamp = new Date(now).toISOString();
  const read = fn => db.runTransaction(fn, {readOnly: true});
  for (const [city, point] of cases) {
    const input = inputFor(city);
    if (city === 'Andim') {
      input.title = city + ' school crossings';
      input.description = 'Accessible entrances and safe community library';
    }
    const direct = await score(db, input, point, stamp);
    assert.equal(direct.bundle.embedding_space, offline.SPACE);
    const members = direct.population.members;
    assert.equal(members.length, expected[city].total);
    const beneficiary = members[0].user_id;
    await review(db, beneficiary);
    const preview = expect(await author.call(0, 'checkMr1', {...input, leaseId}), 200, city + ' check');
    assert.equal(preview.eligibleCount, 9150);
    assert.equal(preview.memberCount, members.length);
    assert.deepEqual(preview.cohortCounts, {direct: expected[city].direct, relative: expected[city].indirect});
    const request = {...input, leaseId, draftId: preview.draftId, reviewed: true};
    const {topicId} = expect(await author.call(1, 'createMr1', request), 200, city + ' create');
    const weights = flat(direct.bundle.model);
    const reference = await read(tx => C.apply(db, tx, topicId, basis(members), weights, stamp));
    assert(reference.snapshot.reviews.some(r => r.profileId === beneficiary));
    const published = await verifyMembers(db, topicId, members, reference);
    assert(same(preview.rows, direct.rows.slice(0, 25).map(row =>
      ({...row, weight: reference.scores[row.uid].weight}))), 'Preview weights differ');
    console.log(city, 'matched every member, component, evidence and weight', published.rows.length);
    if (city !== 'Bilim') continue;
    const newcomer = ['1003', '3976', '1004', '1005', '1006'].find(k => !published.round.members.includes(k));
    assert(newcomer);
    const adopted = expect(await guest.call(1, 'adopt', {profileId: newcomer}), 200, 'Joiner lease');
    const user = (await db.doc('users/' + newcomer).get()).data();
    const issue = (await db.doc('issues/' + topicId).get()).data();
    const extra = joining(user, offline.vectors(user), issue, direct.bundle, published.rows.map(data => ({data})));
    const expanded = [...published.rows, extra];
    const recalculated = await read(tx => C.apply(db, tx, topicId, basis(expanded), weights,
      stamp, reference.snapshot, newcomer));
    const join = i => guest.call(i, 'joinMr1', {topicId, leaseId: adopted.leaseId});
    assert.equal(expect(await join(0), 200, 'Join').already_member, false);
    assert.equal(expect(await join(1), 200, 'Duplicate Join').already_member, true);
    const after = await verifyMembers(db, topicId, expanded, recalculated);
    assert.equal(after.round.revision, 1);
    console.log('Join parity', after.rows.length, 'members. Repeat Join kept revision 1.');
    expect(await guest.call(0, 'release', {leaseId: adopted.leaseId}), 200, 'Joiner release');
  }
}

async function main() {
  guard({projectId: PROJECT});
  process.env.METADATA_SERVER_DETECTION = 'none';
  const refused = restrictConnections();
  const app = initializeApp({projectId: PROJECT});
  const workers = [];
  try {
    const db = getFirestore(app);
    if (process.send) await serve(db, refused);
    else await run(db, workers);
    assert.equal(refused(), 0);
  } finally {
    await Promise.all(workers.map(w => w.close()));
    await deleteApp(app);
  }
}
module.exports = {restrictConnections};
if (require.main === module) main().catch(error => {
  // Assertions only. Never print request data, principals or credentials.
  console.error('Shared test failed', error.name, error.code,
    error.stack.split('\n').filter(line => line.includes('shared-check.js')).slice(0, 3));
  if (error.code === 'ERR_ASSERTION' && typeof error.actual === 'number' &&
      typeof error.expected === 'number') console.error('Actual', error.actual, 'expected', error.expected);
  process.exitCode = 1;
});
