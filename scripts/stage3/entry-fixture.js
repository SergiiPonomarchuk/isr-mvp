'use strict';

// Driver for the Node and intercepted Chrome tests. All identities, time,
// adoption and operation receipts are synthetic and discarded on close.
const assert = require('node:assert/strict');
const {randomUUID: id} = require('node:crypto');
const {identityContract, target, consent} = require('./identity-contract');
const {entry} = require('./authenticated-entry');
const {profile} = require('./interface-access');
const {openForJoin} = require('../../functions/sandbox/join-cutoff');

function fixture(assets) {
  let now = Date.now();
  const clock = () => now;
  const advance = ms => { now += ms; };
  const seconds = () => Math.floor(now / 1000);
  const accounts = new Map(), proofs = new Map(), operations = [];
  const validity = () => ({verified: true, iat: seconds(), exp: seconds() + 3600});
  const {application, operator} = identityContract({
    configuration: target, clock,
    createVerifiers: () => ({
      iap: key => accounts.has(key) && accounts.get(key).edgeEnabled ? {
        ...validity(), sub: key, iss: target.iapIssuer, aud: target.iapAudience
      } : null,
      firebase: token => {
        const uid = proofs.get(token);
        proofs.delete(token);
        return uid && {...validity(), uid, iss: target.authIssuer, aud: target.authAudience,
          provider: 'google.com', name: 'Synthetic operator test', auth_time: seconds(),
          disabled: false, revoked: false};
      },
      account: uid => [...accounts.values()].find(a => a.uid === uid)?.status
    })
  });
  let lease;
  const active = actor => lease?.uid === actor.uid && lease.expiresAt > clock();
  const binding = actor => active(actor) ? {
    leaseId: lease.id, expiresAt: lease.expiresAt, profileId: profile.id, displayName: profile.displayName
  } : null;
  const storage = {
    owns: (actor, key) => active(actor) && lease.id === key,
    exit(actor, key) {
      if (this.releaseUnavailable) throw Error('Offline lease store unavailable');
      if (this.owns(actor, key)) lease = null;
    },
    run(actor, data, flags, worker) {
      const {command} = data;
      if (command === 'adopt') {
        if (data.profileId !== profile.id) return {status: 403};
        if (lease?.expiresAt > clock() && !active(actor)) return {status: 409};
        if (!active(actor)) lease = {uid: actor.uid, id: id(), expiresAt: clock() + 1800000};
      }
      if (command === 'renew') lease.expiresAt = clock() + 1800000;
      if (command === 'release') lease = null;
      // Minimal domain doubles. Do not treat these as real transactions.
      if (command === 'post' && data.topicId !== 'member') return {status: 403};
      if (command === 'reviewContribution' && data.taskId === 'own-task') return {status: 403};
      if (command === 'joinMr1' && !openForJoin({phase: 'chat', ends: '2099-01-01',
        support: data.topicId === 'supported' ? {'1': true} : {}}, clock())) return {status: 403};
      operations.push({command, worker});
      const adoption = binding(actor);
      const results = {
        profiles: {profiles: [{...profile, available: !lease || active(actor) || lease.expiresAt <= clock()}]},
        session: {adoption}, adopt: adoption, release: {released: true},
        renew: adoption && {profileId: profile.id, leaseId: lease.id, expiresAt: lease.expiresAt},
        dashboard: {entries: [], grouped: [], flat: [], profile: {...profile, uid: profile.id},
          names: {}, moderator: flags.owner, reviewer: flags.reviewer},
        watch: {changed: false}, exportAudit: {report: {rows: []}}
      };
      return {status: 200, value: results[command] || {}};
    }
  };
  const gateway = entry({assets, application, clock, storage});
  function visitor() {
    const sub = 'synthetic-edge-' + id(), uid = 'synthetic-account-' + id();
    const reference = operator.enroll(sub, consent);
    const account = {uid, status: {uid, disabled: false, revoked: false, validAfter: 0},
      edgeEnabled: true, loginUid: uid};
    accounts.set(sub, account);
    const connect = () => gateway.connect(() => sub, reference, () => {
      const key = id();
      proofs.set(key, account.loginUid);
      return key;
    });
    const browser = connect();
    let epoch = 0;
    advance(1100);
    function grant(role) {
      const changed = epoch ? operator.change(sub, uid, epoch, role, consent) :
        operator.confirm(sub, uid, reference, role);
      assert(changed, 'Explicit pair confirmation or policy change required');
      epoch++;
      if (!role && lease?.uid === uid) lease = null;
      advance(1100);
    }
    const request = (worker, req, hooks) => gateway.request(worker, browser, req, hooks);
    return {request, grant, account, anotherBrowser: () => {
      const other = connect();
      return (worker, req) => gateway.request(worker, other, req);
    }};
  }
  return {visitor, operations, advance, clock, close: gateway.close,
    simulateReleaseFailure(value) { storage.releaseUnavailable = value; }};
}

const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
function withAssets() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'bilim-entry-'));
  try {
    const dir = path.join(temp, 'trial');
    const manifest = require('./build').build(dir, 'trial', 15169);
    assert(!Object.keys(manifest.server).some(key => /identity-contract|authenticated-entry|entry-worker|entry-fixture/.test(key)));
    return require('./authenticated-entry').originalAssets(manifest, file => fs.readFileSync(path.join(dir, file)));
  } finally {
    fs.rmSync(temp, {recursive: true, force: true});
  }
}

module.exports = {fixture, withAssets};
