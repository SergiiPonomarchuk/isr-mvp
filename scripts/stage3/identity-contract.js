'use strict';

// Stage 3AD. A single in-memory test authority, excluded from the local build.
// All verification results come from the harness, never from request fields.
const {createHash, randomUUID} = require('node:crypto');
const {isDeepStrictEqual} = require('node:util');

const target = Object.freeze({
  project: 'demo-bilim-contract', projectNumber: '000000000001',
  region: 'us-central1', service: 'bilim-contract', database: '(default)',
  generation: 'synthetic-generation-1', origin: 'https://bilim.invalid',
  iapIssuer: 'https://cloud.google.com/iap',
  iapAudience: '/projects/000000000001/locations/us-central1/services/bilim-contract',
  iapCallback: 'https://iap.googleapis.com/v1/oauth/clientIds/synthetic:handleRedirect',
  authIssuer: 'https://securetoken.google.com/demo-bilim-contract',
  authAudience: 'demo-bilim-contract',
  authCallback: 'https://demo-bilim-contract.invalid/__/auth/handler'
});
const consent = 'synthetic-notice-1';
const minute = 60000;
const digest = value => createHash('sha256').update(value).digest('hex');
const opaque = value => typeof value === 'string' && value.length > 0 && value.length <= 4096;
const synthetic = value => typeof value === 'string' && /^synthetic-[a-z0-9_-]{1,80}$/.test(value);
// Both capabilities must be explicitly granted for the 3T coverage case.
const roleAllowed = role => ['participant', 'owner', 'reviewer', 'owner+reviewer'].includes(role);
const permits = (role, required) => roleAllowed(role) && roleAllowed(required) &&
  (required === 'participant' || role === required || role === 'owner+reviewer');
const seconds = n => Number.isSafeInteger(n) && n >= 0 && Number.isSafeInteger(n * 1000);

// Neither a hosted target nor a fallback to environment defaults is supported.
function identityContract({configuration, clock, createVerifiers}) {
  if (!isDeepStrictEqual(configuration, target) || typeof clock !== 'function' ||
      typeof createVerifiers !== 'function') throw Error('Invalid offline identity configuration.');
  let last = 0;
  function time() {
    const t = clock();
    if (!Number.isSafeInteger(t) || t <= 0 || t < last || !Number.isSafeInteger(t + 15 * minute))
      throw Error('Invalid authority clock.');
    last = t;
    return t;
  }
  time();
  const verify = createVerifiers(target);
  if (['iap', 'firebase', 'account'].some(key => typeof verify?.[key] !== 'function'))
    throw Error('Missing verification double.');

  const grants = new Map(), challenges = new Map(), starts = new Map();
  const sessions = new Map(), used = new Map();
  // Object identity is the compare-and-swap guard in this single process.
  // Every policy change replaces the object, even if the role is unchanged.
  function replace(grant) {
    grants.set(grant.subject, grant);
    for (const [key, session] of sessions)
      if (session.grant.subject === grant.subject) sessions.delete(key);
  }
  function current(subject, now) {
    const grant = grants.get(subject);
    if (grant?.until <= now) {
      grants.delete(subject);
      return undefined;
    }
    return grant;
  }
  function available(uid, subject, now) {
    for (const key of grants.keys())
      if (key !== subject && current(key, now)?.uid === uid) return false;
    return true;
  }

  // Only the operator has this interface. Consent is recorded independently
  // of the acknowledgment made in the browser.
  function enroll(subject, notice) {
    const now = time();
    if (!synthetic(subject) || notice !== consent || current(subject, now)) return null;
    const reference = randomUUID();
    replace({state: 'new', subject, notice, reference: digest(reference),
      after: now, until: now + 10 * minute});
    return reference;
  }
  function confirm(subject, uid, reference, role) {
    const now = time(), g = current(subject, now);
    if (g?.state !== 'pending' || !opaque(reference) || g.reference !== digest(reference) ||
        g.uid !== uid || !roleAllowed(role) || !available(uid, subject, now)) return false;
    replace({state: 'active', subject, uid, name: g.name, notice: g.notice,
      epoch: 1, after: now, role});
    return true;
  }
  function change(subject, uid, epoch, role, notice) {
    const now = time(), g = current(subject, now);
    if (!g || !['active', 'withdrawn'].includes(g.state) || g.uid !== uid ||
        g.epoch !== epoch || !Number.isSafeInteger(epoch + 1) || notice !== consent ||
        !(roleAllowed(role) || (role === null && g.state === 'active'))) return false;
    replace({...g, state: role === null ? 'withdrawn' : 'active', role,
      epoch: epoch + 1, after: now});
    return true;
  }

  function valid(proof, issuer, audience, now) {
    return proof?.verified === true && proof.iss === issuer && proof.aud === audience &&
      seconds(proof.iat) && seconds(proof.exp) && proof.iat * 1000 <= now && now < proof.exp * 1000;
  }
  function edge(iap, now) {
    return valid(iap, target.iapIssuer, target.iapAudience, now) && synthetic(iap.sub);
  }
  // Check ingress independently of having an application session. Only
  // the verified subject is returned, and only to the trusted adapter.
  async function ingress(assertion) {
    if (!opaque(assertion)) return null;
    const iap = await verify.iap(assertion);
    return edge(iap, time()) ? iap.sub : null;
  }
  function accountOK(status, uid, authTime) {
    return status?.uid === uid && status.disabled === false && status.revoked === false &&
      seconds(status.validAfter) && authTime >= status.validAfter * 1000;
  }
  function loginOK(fb, g, now) {
    return valid(fb, target.authIssuer, target.authAudience, now) &&
      fb.provider === 'google.com' && fb.disabled === false && fb.revoked === false &&
      synthetic(fb.uid) && (g.state === 'new' || g.uid === fb.uid) &&
      typeof fb.name === 'string' && fb.name.trim().length > 0 && fb.name.length <= 200 &&
      seconds(fb.auth_time) && fb.auth_time <= fb.iat &&
      fb.auth_time * 1000 > g.after && now - fb.auth_time * 1000 <= 5 * minute;
  }

  // The future trusted adapter supplies context and the opaque proof inputs.
  async function begin({origin, context, assertion, notice, reference}) {
    if (origin !== target.origin || !opaque(context) || !opaque(assertion) || notice !== consent)
      return null;
    const iap = {...await verify.iap(assertion)};
    const now = time();
    if (!edge(iap, now)) return null;
    const g = current(iap.sub, now);
    if (!g || g.notice !== notice || !(g.state === 'active' ||
        (g.state === 'new' && opaque(reference) && digest(reference) === g.reference))) return null;
    const recent = (starts.get(g.subject) || []).filter(t => t > now - minute);
    if (recent.length >= 6) return null;
    starts.set(g.subject, [...recent, now]);
    const nonce = randomUUID();
    challenges.set(digest(nonce), {origin, context: digest(context), grant: g, until: now + minute});
    return nonce;
  }

  async function exchange({origin, context, assertion, nonce, token}) {
    if (!opaque(nonce)) return null;
    const key = digest(nonce), challenge = challenges.get(key);
    // Claim before the first await. Even failed exchanges consume the nonce.
    if (!challenge || !challenges.delete(key) || challenge.origin !== origin ||
        !opaque(context) || challenge.context !== digest(context) ||
        !opaque(assertion) || !opaque(token)) return null;
    const g = challenge.grant;
    const fresh = now => now < challenge.until && current(g.subject, now) === g;
    if (!fresh(time())) return null;
    const iap = {...await verify.iap(assertion)};
    if (!edge(iap, time()) || iap.sub !== g.subject) return null;
    const fb = {...await verify.firebase(token)};
    if (!loginOK(fb, g, time())) return null;
    const authTime = fb.auth_time * 1000;
    const status = await verify.account(fb.uid);
    const now = time(), proofKey = digest(token);
    // No asynchronous gap between the final checks and publishing state.
    if (!fresh(now) || !edge(iap, now) || !loginOK(fb, g, now) ||
        !accountOK(status, fb.uid, authTime) || used.has(proofKey)) return null;
    used.set(proofKey, fb.exp * 1000);
    if (g.state === 'new') {
      if (!available(fb.uid, g.subject, now)) return null;
      replace({...g, state: 'pending', uid: fb.uid, name: fb.name.trim()});
      return {pending: true};
    }
    const secret = randomUUID(), scope = randomUUID();
    const until = Math.min(now + 15 * minute, fb.exp * 1000, iap.exp * 1000);
    sessions.set(digest(secret), {scope, grant: g, until, authTime});
    return {secret, scope, until};
  }

  // Private server-side resolution only. Never serialize this principal to a view.
  async function resolve({origin, assertion, secret, scope}, required = 'participant') {
    if (origin !== target.origin || !opaque(assertion) || !opaque(secret) ||
        !roleAllowed(required)) return null;
    const key = digest(secret), s = sessions.get(key);
    if (!s || s.scope !== scope || s.until <= time()) return null;
    const g = s.grant;
    if (!permits(g.role, required)) return null;
    const iap = {...await verify.iap(assertion)};
    if (!edge(iap, time()) || iap.sub !== g.subject) return null;
    const status = await verify.account(g.uid);
    const now = time();
    if (!accountOK(status, g.uid, s.authTime)) {
      sessions.delete(key);
      return null;
    }
    if (sessions.get(key) !== s || current(g.subject, now) !== g ||
        !edge(iap, now) || s.until <= now) return null;
    return {uid: g.uid, name: g.name, epoch: g.epoch, role: g.role, sessionId: s.scope};
  }
  async function exit({origin, assertion, secret, scope}) {
    if (origin !== target.origin || !opaque(assertion) || !opaque(secret)) return false;
    const key = digest(secret), s = sessions.get(key);
    if (!s || s.scope !== scope) return false;
    const iap = await verify.iap(assertion);
    return edge(iap, time()) && iap.sub === s.grant.subject &&
      sessions.get(key) === s && sessions.delete(key);
  }
  function sweep() {
    const now = time();
    for (const subject of grants.keys()) current(subject, now);
    for (const map of [challenges, sessions])
      for (const [key, item] of map) if (item.until <= now) map.delete(key);
    for (const [key, until] of used) if (until <= now) used.delete(key);
    for (const [key, times] of starts) if (times.at(-1) <= now - minute) starts.delete(key);
    return {grants: grants.size, sessions: sessions.size, challenges: challenges.size, proofs: used.size};
  }
  const closed = fn => async (...args) => {
    try { return await fn(...args); } catch { return null; }
  };
  return {operator: {enroll, confirm, change, sweep}, application: {
    ingress: closed(ingress), begin: closed(begin), exchange: closed(exchange), resolve: closed(resolve), exit: closed(exit)
  }};
}

module.exports = {identityContract, target, consent, permits};
