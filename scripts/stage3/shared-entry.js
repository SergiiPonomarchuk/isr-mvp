'use strict';

// Emulator-only implementation for post-pairing requests. The private
// process harness supplies verified doubles separately from browser JSON.
const {randomUUID: id, createHash} = require('node:crypto');
const {target, consent, edge, loginOK, accountOK} = require('./proof-policy');
const {pairedRuntime, validLedger} = require('./cohort-runtime');
const {handle} = require('./entry-worker');
const {admit} = require('./admission');
const {EventEmitter} = require('node:events');
const {pinned} = require('./generation');
const {commands, authorized} = require('../stage2/service');

const digest = value => createHash('sha256').update(value).digest('hex');
const denied = () => Object.assign(Error('Access denied'), {code: 'unauthenticated'});
const requireAccess = ok => { if (!ok) throw denied(); };
const minute = 60000;
const tables = ['sandboxLoginStarts', 'sandboxLoginChallenges', 'sandboxLoginProofs', 'sandboxEntrySessions'];
const recovery = new Set(['exit', 'release', 'session']);

function active(policy, boundary, now) {
  return policy?.state === 'active' && policy.enabled === true && policy.invited === true && policy.notice === consent &&
    Number.isSafeInteger(policy.epoch) && policy.epoch > 0 && policy.uid === boundary.uid &&
    typeof policy.name === 'string' && policy.name.trim().length > 0 && policy.name.length <= 200 &&
    policy.subject === boundary.iap.sub && edge(boundary.iap, now) &&
    Number.isSafeInteger(policy.after) && policy.after < now &&
    typeof policy.owner === 'boolean' && typeof policy.reviewer === 'boolean';
}

function connect(db, clock, pause, review) {
  if (db.databaseId !== target.database) throw Error('Unexpected sandbox database.');
  async function gate(tx, ledger, marker, allowClosed = false) {
    const row = (await tx.get(ledger)).data();
    requireAccess(validLedger(row) && (allowClosed || !row.closed) &&
      (await tx.get(marker)).get('version') === pinned);
  }
  // Runs inside every business transaction and before returning a result.
  // The runtime also checks the session root and command entitlement.
  async function check(tx, auth, policy, ledger, marker) {
    const now = clock();
    requireAccess(active(policy, auth.boundary, now) && auth.visitor.until > now &&
      policy.owner === auth.policy.owner && policy.reviewer === auth.policy.reviewer &&
      accountOK(policy, auth.uid, auth.authTime) && auth.authTime > policy.after);
    await gate(tx, ledger, marker, auth.recovery);
  }
  const runtime = pairedRuntime(db, clock, check, pause);
  function transact(kind, limit, fn) {
    return runtime.identity(kind, limit, (client, ledger, marker) =>
      client.runTransaction(tx => fn(tx, ledger, marker), {maxAttempts: 4}));
  }

  async function request(boundary, req, connection = new EventEmitter()) {
    const {uid, context, iap} = boundary;
    if (!edge(iap, clock()) || !/^synthetic-[a-z0-9-]{1,80}$/.test(uid) ||
        typeof context !== 'string' || !context) return {status: 403};
    const access = db.collection('sandboxAccess').doc(uid);
    const browser = digest(context);
    let credentials, login, auth, command, held, exiting = false;
    const policyFor = async tx => {
      const policy = (await tx.get(access)).data();
      requireAccess(active(policy, boundary, clock()));
      return policy;
    };
    function challenge() {
      const nonce = id();
      const rate = db.collection(tables[0]).doc(digest(iap.sub));
      const ref = db.collection(tables[1]).doc(digest(nonce));
      return transact('challenge', [16, 8, 0], async (tx, ledger, marker) => {
        await gate(tx, ledger, marker);
        const policy = await policyFor(tx);
        const recent = (await tx.get(rate)).get('starts') || [];
        const now = clock(), starts = recent.filter(t => t > now - minute);
        if (starts.length >= 6) throw Object.assign(Error('Start limit'), {code: 'resource-exhausted'});
        const until = now + minute;
        tx.set(rate, {starts: [...starts, now], until});
        tx.create(ref, {browser, uid, subject: iap.sub, epoch: policy.epoch, until});
        return nonce;
      });
    }
    async function exchange(nonce) {
      const proof = boundary.proof;
      const ref = db.collection(tables[1]).doc(digest(nonce));
      const session = {scope: id(), secret: id()};
      const root = db.collection(tables[3]).doc(digest(session.secret));
      const accepted = await transact('exchange', [20, 8, 4], async (tx, ledger, marker) => {
        await gate(tx, ledger, marker);
        const pending = (await tx.get(ref)).data();
        if (!pending) return false;
        const policy = (await tx.get(access)).data(), now = clock();
        const valid = pending.until > now && pending.uid === uid && pending.browser === browser &&
          pending.subject === iap.sub && active(policy, boundary, now) && policy.epoch === pending.epoch &&
          loginOK(proof, policy, now) && proof.uid === uid && accountOK(policy, uid, proof.auth_time * 1000) &&
          typeof proof.jti === 'string' && proof.jti.length > 0;
        const used = valid && db.collection(tables[2]).doc(digest(proof.jti));
        const seen = valid && (await tx.get(used)).exists;
        // Also consume a failed attempt. A retry cannot obtain a second login.
        tx.delete(ref);
        if (!valid || seen) return false;
        tx.create(used, {until: proof.exp * 1000});
        tx.create(root, {uid, browser, active: true, scope: session.scope, epoch: policy.epoch,
          authTime: proof.auth_time * 1000, until: Math.min(now + 15 * minute, iap.exp * 1000, proof.exp * 1000)});
        return true;
      });
      if (accepted) credentials = session;
      return accepted;
    }

    async function resolve(disclose = false) {
      const {secret, scope} = boundary.cookie || {};
      if (typeof secret !== 'string' || !secret || typeof scope !== 'string') return null;
      const root = db.collection(tables[3]).doc(digest(secret));
      const recoveryRequest = recovery.has(command);
      // A watch must validate the profile too. Perform that read under
      // the same lock as the current policy, session and both lease rows.
      const watch = disclose && review && command === 'watch';
      if (watch) requireAccess(typeof held === 'string' && held.length > 0);
      const limit = (watch ? 7 : disclose && held ? 6 : 4) * 4;
      return transact(recoveryRequest ? 'session' : 'resolve', [limit, 0, 0], async (tx, ledger, marker) => {
        await gate(tx, ledger, marker, recoveryRequest);
        const policy = await policyFor(tx);
        const s = (await tx.get(root)).data();
        requireAccess(s?.active === true && s.uid === uid && s.browser === browser &&
          s.scope === scope && s.until > clock() && s.epoch === policy.epoch &&
          s.authTime > policy.after && accountOK(policy, uid, s.authTime));
        if (disclose) {
          requireAccess(policy.epoch === auth.epoch && policy.owner === auth.policy.owner &&
            policy.reviewer === auth.policy.reviewer && s.authTime === auth.authTime &&
            s.until === auth.visitor.until && (!command || command === 'identify' || authorized(policy, command)));
          if (held) {
            const binding = (await tx.get(db.collection('sandboxAdoptions').doc(uid))).data();
            requireAccess(binding?.leaseId === held && binding.expiresAt > clock());
            const lease = (await tx.get(db.collection('sandboxProfileLeases').doc(binding.profileId))).data();
            requireAccess(lease?.leaseId === held && lease.uid === uid && lease.expiresAt === binding.expiresAt);
            if (watch) {
              const profile = await tx.get(db.collection('users').doc(binding.profileId));
              requireAccess(profile.get('sandboxEligible') === true && binding.expiresAt > clock());
            }
          }
          return true;
        }
        login = {scope, until: s.until, csrf: digest('csrf:' + secret), view: digest('view:' + secret),
          owner: policy.owner, reviewer: policy.reviewer};
        auth = {uid, epoch: policy.epoch, boundary, policy, authTime: s.authTime, accounted: true,
          finalDisclosure: review, recovery: recoveryRequest, visitor: {session: root, until: s.until,
            ref: root.collection('views').doc(login.view)}};
        return login;
      });
    }
    async function call(kind, data) {
      if (kind === 'begin') return challenge();
      if (kind === 'exchange') return exchange(data);
      if (kind === 'session') return resolve();
      requireAccess(auth && login);
      if (kind === 'exit') {
        await transact('release', [4, 4, 0], async tx => {
          const ref = auth.visitor.session;
          const s = (await tx.get(ref)).data();
          requireAccess(s?.active && s.uid === uid && s.scope === login.scope);
          tx.update(ref, {active: false});
        });
        exiting = true;
        return true;
      }
      requireAccess(kind === 'operation' && data.data.command === command && authorized(auth.policy, command));
      // The verified server policy is the only source of actor privileges.
      auth.actor = {uid, name: auth.policy.name, accountOwner: auth.policy.owner,
        moderator: auth.policy.owner || commands.reviewer.includes(command)};
      await pause?.('operation');
      const input = data.data;
      // The final disclosure gate below completes paired review watches.
      const value = command === 'watch' ?
        {changed: await runtime.shared.wait(connection, auth, input, () => edge(iap, clock()))} :
        await runtime.dispatch(auth, input);
      if (command === 'support' && value.confirm) await runtime.shared.grant(auth, input, clock() + 120000);
      if (command === 'todo' || (command === 'detail' && ['latest', 'posts'].includes(input.kind) && !input.after))
        await runtime.shared.grant(auth, input, auth.visitor.until);
      if (data.leased && command !== 'release') held = data.data.leaseId;
      if (command === 'session') held = value.adoption?.leaseId;
      if (command === 'adopt') held = value.leaseId;
      if (command === 'dashboard') Object.assign(value, {moderator: login.owner, reviewer: login.reviewer});
      return {status: 200, value};
    }
    try {
      if (req.path === '/reader' && typeof req.raw === 'string' && Buffer.byteLength(req.raw) <= 65536)
        command = JSON.parse(req.raw)?.command;
      const serve = async () => {
        const result = await handle(req, call);
        if (result.status === 200 && login && !exiting) {
          await pause?.('disclosure');
          await resolve(true);
        }
        if (credentials && result.status === 200) result.cookie = credentials;
        return result;
      };
      return await (review ? admit(runtime.ledger, clock, iap.sub, command, serve) : serve());
    } catch (error) {
      const codes = {'resource-exhausted': 429, 'already-exists': 409, unauthenticated: 401,
        unavailable: 503, 'permission-denied': 403, 'invalid-argument': 400, 'failed-precondition': 403};
      return {status: codes[error.code] || 403};
    }
  }

  // The operator invokes cleanup separately. Limit the work per invocation
  // and never accept a client-selected collection, expiry time or query.
  async function cleanup() {
    return transact('cleanup', [288, 0, 288], async tx => {
      const refs = [], now = clock();
      for (const table of tables) {
        const docs = await tx.get(db.collection(table).where('until', '<=', now).limit(12));
        for (const doc of docs.docs) {
          requireAccess(/^[a-f0-9]{64}$/.test(doc.id) && Number.isSafeInteger(doc.get('until')));
          refs.push(doc.ref);
        }
      }
      // Firestore does not cascade deletion of a session into its grants.
      for (const group of ['topics', 'pending']) {
        const page = await tx.get(db.collectionGroup(group).where('until', '<=', now).limit(12));
        for (const doc of page.docs) {
          const parts = doc.ref.path.split('/');
          if (parts.length === 6 && parts[0] === tables[3] && parts[2] === 'views' &&
              parts[4] === group && [1, 3, 5].every(i => /^[a-f0-9]{64}$/.test(parts[i])) &&
              Number.isSafeInteger(doc.get('until')) && doc.get('until') <= now) refs.push(doc.ref);
        }
      }
      for (const ref of refs) tx.delete(ref);
      return refs.length;
    });
  }
  return {request, cleanup};
}

const sharedEntry = (db, clock, pause) => connect(db, clock, pause, false);
const reviewEntry = db => connect(db, Date.now, undefined, true);
module.exports = {sharedEntry, reviewEntry};
