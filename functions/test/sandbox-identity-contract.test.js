'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {target, consent, identityContract} = require('../../scripts/stage3/identity-contract');

const sub = 'synthetic-edge-a', uid = 'synthetic-account-a';
const other = 'synthetic-edge-b', second = 'synthetic-account-b';
const origin = target.origin;
const start = 1800000000123;

function fixture() {
  let now = start;
  const tokens = new Map();
  const sec = () => Math.floor(now / 1000);
  const validity = () => ({verified: true, iat: sec(), exp: sec() + 3600});
  const assertions = new Map([[sub, sub], [other, other]]);
  const doubles = {
    iap: key => ({...validity(), iss: target.iapIssuer, aud: target.iapAudience, sub: assertions.get(key)}),
    firebase: token => tokens.get(token),
    account: id => ({uid: id, disabled: false, revoked: false, validAfter: 0})
  };
  const {application: app, operator: op} = identityContract({
    configuration: {...target}, clock: () => now, createVerifiers: () => doubles
  });
  const request = {origin, context: 'synthetic-browser-a', assertion: sub, notice: consent};
  function proof(patch = {}) {
    const key = 'synthetic-proof-' + tokens.size;
    tokens.set(key, {...validity(), uid, iss: target.authIssuer, aud: target.authAudience,
      provider: 'google.com', disabled: false, revoked: false, name: 'Synthetic visitor',
      auth_time: sec(), ...patch});
    return key;
  }
  const tick = (ms = 1000) => { now += ms; };
  async function pair() {
    const reference = op.enroll(sub, consent);
    tick();
    const nonce = await app.begin({...request, reference});
    assert.deepEqual(await app.exchange({...request, nonce, token: proof()}), {pending: true});
    return reference;
  }
  async function approve(role = 'participant') {
    const reference = await pair();
    assert.equal(op.confirm(sub, uid, reference, role), true);
    tick();
  }
  async function login(patch = {}) {
    const nonce = await app.begin(request);
    return app.exchange({...request, nonce, token: proof(), ...patch});
  }
  const actor = (session, role) => app.resolve({...request, ...session}, role);
  const empty = () => assert.equal(op.sweep().sessions, 0);
  return {app, op, request, proof, sec, tick, doubles, pair, approve, login, actor, empty};
}

test('pin every offline setting before constructing verification doubles', () => {
  let factories = 0;
  const create = (configuration, clock = () => start) =>
    identityContract({configuration, clock, createVerifiers() { factories++; }});
  for (const key of Object.keys(target)) {
    const clone = {...target};
    delete clone[key];
    assert.throws(() => create(clone), /configuration/);
    assert.throws(() => create({...target, [key]: 'different'}), /configuration/);
  }
  for (const extra of [{emulator: true}, {normal: true}, {skipChecks: true}])
    assert.throws(() => create({...target, ...extra}), /configuration/);
  for (const value of [null, 0, NaN, start + 0.5, Number.MAX_SAFE_INTEGER])
    assert.throws(() => create(target, () => value), /clock/);
  assert.equal(factories, 0);
  assert.throws(() => create(target), /Missing verification/);
});

test('first pairing is private, one-use and needs explicit confirmation and new authentication', async () => {
  const {op, app, request, proof, actor, tick, empty} = fixture();
  assert.equal(app.confirm, undefined);
  assert.equal(op.enroll(sub, 'different-notice'), null);
  assert.equal(await app.begin(request), null);
  const reference = op.enroll(sub, consent);
  assert.equal(op.enroll(sub, consent), null);
  tick();
  for (const patch of [{reference: 'unknown'}, {assertion: other}, {notice: ''}, {origin: origin + '/'}])
    assert.equal(await app.begin({...request, reference, ...patch}), null);
  const a = await app.begin({...request, reference}), b = await app.begin({...request, reference});
  assert.deepEqual(await app.exchange({...request, nonce: a, token: proof(), role: 'owner'}), {pending: true});
  assert.equal(await app.begin({...request, reference}), null);
  assert.equal(op.confirm(sub, second, reference, 'owner'), false);
  assert.equal(op.confirm(sub, uid, 'wrong', 'owner'), false);
  assert.equal(op.confirm(sub, uid, reference, 'admin'), false);
  assert.equal(op.confirm(sub, uid, reference, 'participant'), true);
  assert.equal(op.confirm(sub, uid, reference, 'owner'), false);
  const old = proof();
  tick();
  assert.equal(await app.exchange({...request, nonce: b, token: proof()}), null);
  const nonce = await app.begin(request);
  assert.equal(await app.exchange({...request, nonce, token: old}), null);
  empty();
  const fresh = await app.begin(request);
  const session = await app.exchange({...request, nonce: fresh, token: proof(), role: 'owner'});
  assert.deepEqual(Object.keys(session).sort(), ['scope', 'secret', 'until']);
  assert.equal((await actor(session)).role, 'participant');
  for (const role of ['owner', 'reviewer', 'unknown']) assert.equal(await actor(session, role), null);
});

test('expired unused and pending enrollments close and release their reservations', async () => {
  const {op, app, request, tick, pair, empty} = fixture();
  const unused = op.enroll(other, consent);
  const pending = await pair();
  tick(600000);
  assert.equal(await app.begin({...request, reference: unused, assertion: other}), null);
  assert.equal(op.confirm(sub, uid, pending, 'owner'), false);
  assert.deepEqual(op.sweep(), {grants: 0, sessions: 0, challenges: 0, proofs: 1});
  assert.ok(op.enroll(sub, consent));
  tick(3600000);
  empty();
  assert.equal(op.sweep().proofs, 0);
});

test('two subjects cannot reserve the same account even during concurrent enrollment', async () => {
  const {op, app, request, tick, proof, empty} = fixture();
  const requests = [sub, other].map(assertion => ({...request, assertion, reference: op.enroll(assertion, consent)}));
  tick();
  const attempts = await Promise.all(requests.map(async r =>
    app.exchange({...r, nonce: await app.begin(r), token: proof()})));
  assert.equal(attempts.filter(a => a?.pending).length, 1);
  const winner = attempts.findIndex(a => a?.pending);
  const confirms = requests.map(r => op.confirm(r.assertion, uid, r.reference, 'participant'));
  assert.equal(confirms[winner], true);
  assert.equal(confirms[1 - winner], false);
  empty();
});

test('bound challenge is consumed even on a wrong context, subject, account or origin', async () => {
  for (const patch of [{context: 'other-tab'}, {origin: origin + '.invalid'}, {assertion: other},
    {assertion: 'unsigned'}, {token: 'unknown'}, {token: {}}, {assertion: null}]) {
    const {app, request, approve, proof, empty} = fixture();
    await approve();
    const nonce = await app.begin(request);
    assert.ok(nonce);
    assert.equal(await app.exchange({...request, nonce, token: proof(), ...patch}), null);
    assert.equal(await app.exchange({...request, nonce, token: proof()}), null);
    empty();
  }
});

test('six starts in a rolling minute per subject, including multiple tabs and first pairing', async () => {
  const {app, request, approve, tick, proof, empty} = fixture();
  await approve();
  const keys = await Promise.all(Array.from({length: 8}, (_, i) =>
    app.begin({...request, context: 'tab-' + i})));
  assert.equal(keys.filter(Boolean).length, 5);
  tick(60000);
  assert.equal(await app.exchange({...request, context: 'tab-0', nonce: keys[0], token: proof()}), null);
  assert.ok(await app.begin(request));
  empty();
});

test('parallel exchanges of one challenge or one proof issue exactly one session', async () => {
  for (const sameChallenge of [true, false]) {
    const {app, op, request, approve, proof, actor} = fixture();
    await approve();
    const nonce = await app.begin(request), token = proof();
    const secondAttempt = sameChallenge ? {nonce, token: proof()} : {nonce: await app.begin(request), token};
    const results = await Promise.all([app.exchange({...request, nonce, token}),
      app.exchange({...request, ...secondAttempt})]);
    assert.equal(results.filter(Boolean).length, 1);
    assert.equal((await actor(results.find(Boolean))).uid, uid);
    assert.equal(await app.exchange({...request, nonce: await app.begin(request), token}), null);
    assert.equal(op.sweep().sessions, 1);
  }
});

test('reject wrong pairing and malformed Firebase checks, including seconds vs milliseconds', async () => {
  const s = Math.floor(start / 1000) + 2;
  for (const patch of [{uid: second}, {verified: false}, {verified: undefined}, {iss: 'wrong'}, {aud: 'wrong'},
    {provider: 'password'}, {name: ' '}, {revoked: true}, {disabled: true}, {disabled: undefined},
    {auth_time: s - 1}, {auth_time: s + 1}, {auth_time: s * 1000}, {auth_time: s + 0.1},
    {iat: s + 1}, {exp: s}, {iat: s - 1}, {exp: undefined}]) {
    const {login, approve, proof, empty} = fixture();
    await approve();
    assert.equal(await login({token: proof(patch)}), null, Object.keys(patch).join(','));
    empty();
  }
  const {approve, tick, login, proof, empty} = fixture();
  await approve();
  const old = proof();
  tick(300000);
  assert.equal(await login({token: old}), null);
  empty();
});

test('IAP check is mandatory at challenge, exchange and session resolution', async () => {
  for (const patch of [{iss: 'wrong'}, {aud: origin}, {sub: other}, {verified: false},
    {iat: start}, {exp: 1}, {sub: ''}, {aud: [target.iapAudience]}]) {
    const {app, request, approve, login, actor, doubles, proof, op} = fixture();
    await approve();
    const session = await login(), nonce = await app.begin(request);
    const original = doubles.iap;
    doubles.iap = key => ({...original(key), ...patch});
    assert.equal(await app.begin(request), null);
    assert.equal(await app.exchange({...request, nonce, token: proof()}), null);
    assert.equal(await actor(session), null);
    assert.equal(op.sweep().sessions, 1);
  }
});

test('verifier outages, incomplete status and account revocation deny access', async () => {
  for (const verifier of ['iap', 'firebase', 'account']) {
    for (const failure of [() => undefined, async () => { throw Error('private failure'); }]) {
      const {approve, app, request, doubles, empty, proof} = fixture();
      await approve();
      const nonce = await app.begin(request);
      doubles[verifier] = failure;
      assert.equal(await app.exchange({...request, nonce, token: proof()}), null);
      empty();
    }
  }
  for (const patch of [{uid: second}, {revoked: true}, {revoked: null}, {disabled: true},
    {validAfter: undefined}, {validAfter: start}, {validAfter: Math.floor(start / 1000) + 3}]) {
    const {approve, login, actor, doubles, empty} = fixture();
    await approve();
    const session = await login();
    assert.ok(await actor(session));
    const original = doubles.account;
    doubles.account = key => ({...original(key), ...patch});
    assert.equal(await login(), null);
    assert.equal(await actor(session), null);
    doubles.account = original;
    assert.equal(await actor(session), null);
    empty();
  }
});

test('withdrawal and re-invitation invalidate existing sessions, challenges and prior authentication', async () => {
  const {op, app, request, approve, actor, tick, proof, login, empty} = fixture();
  await approve('owner');
  const session = await login(), nonce = await app.begin(request), old = proof();
  assert.ok(await actor(session, 'owner'));
  assert.equal(await actor(session, 'reviewer'), null);
  assert.equal(op.change(sub, second, 1, null, consent), false);
  assert.equal(op.change(sub, uid, 1, null, consent), true);
  assert.equal(await app.begin(request), null);
  assert.equal(op.change(sub, uid, 1, 'owner', consent), false);
  assert.equal(op.change(sub, uid, 2, 'reviewer', 'wrong'), false);
  assert.equal(op.change(sub, uid, 2, 'reviewer', consent), true);
  tick();
  assert.equal(await actor(session), null);
  assert.equal(await app.exchange({...request, nonce, token: proof()}), null);
  assert.equal(await login({token: old}), null);
  empty();
  const fresh = await login();
  assert.equal((await actor(fresh, 'reviewer')).epoch, 3);
  assert.equal(await actor(fresh, 'owner'), null);
});

test('check for a changed invitation or expiry after awaiting the account lookup', async () => {
  for (const action of ['change', 'withdraw', 'expire', 'clock']) {
    const {op, doubles, approve, tick, login, empty} = fixture();
    await approve();
    const account = doubles.account;
    doubles.account = async id => {
      if (action === 'expire') tick(60000);
      else if (action === 'clock') tick(-1);
      else assert.ok(op.change(sub, uid, 1, action === 'change' ? 'owner' : null, consent));
      return account(id);
    };
    assert.equal(await login(), null);
    if (action === 'clock') tick(1);
    empty();
  }
});

test('a sign-out or withdrawal during resolution prevents stale disclosure', async () => {
  for (const action of ['withdraw', 'exit']) {
    const {op, app, request, approve, login, actor, doubles, empty} = fixture();
    await approve();
    const session = await login();
    let resume, entered;
    const started = new Promise(done => { entered = done; });
    doubles.account = () => new Promise(done => { resume = done; entered(); });
    const pending = actor(session);
    await started;
    if (action === 'exit') assert.ok(await app.exit({...request, ...session}));
    else assert.ok(op.change(sub, uid, 1, null, consent));
    resume({uid, disabled: false, revoked: false, validAfter: 0});
    assert.equal(await pending, null);
    empty();
  }
});

test('session follows the earliest deadline and exit cannot affect another login', async () => {
  const {app, request, approve, login, proof, actor, tick, sec, doubles, empty} = fixture();
  await approve();
  const first = await login(), next = await login();
  assert.equal(first.until, start + 2000 + 900000);
  assert.equal(await actor({...first, scope: next.scope}), null);
  assert.equal(await actor({...first, origin: 'http://bilim.invalid'}), null);
  assert.equal(await app.exit({...request, ...first, assertion: other}), false);
  assert.equal(await app.exit({...request, ...first, scope: next.scope}), false);
  assert.equal(await app.exit({...request, ...first}), true);
  assert.equal(await app.exit({...request, ...first}), false);
  assert.equal(await actor(first), null);
  assert.ok(await actor(next));
  const fb = await login({token: proof({exp: sec() + 7})});
  const original = doubles.iap;
  doubles.iap = key => ({...original(key), exp: sec() + 3});
  const edge = await login();
  assert.equal(edge.until, (sec() + 3) * 1000);
  assert.equal(fb.until, (sec() + 7) * 1000);
  tick(3000);
  assert.equal(await actor(edge), null);
  assert.ok(await actor(fb));
  tick(4000);
  assert.equal(await actor(fb), null);
  tick(893000);
  assert.equal(await actor(next), null);
  empty();
});
