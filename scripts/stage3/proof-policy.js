'use strict';
// Shared offline proof checks. No authority, verifiers or operator methods.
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
const synthetic = value => typeof value === 'string' && /^synthetic-[a-z0-9_-]{1,80}$/.test(value);
// Both capabilities must be explicitly granted for the 3T coverage case.
const seconds = n => Number.isSafeInteger(n) && n >= 0 && Number.isSafeInteger(n * 1000);

function valid(proof, issuer, audience, now) {
  return proof?.verified === true && proof.iss === issuer && proof.aud === audience &&
    seconds(proof.iat) && seconds(proof.exp) && proof.iat * 1000 <= now && now < proof.exp * 1000;
}
function edge(iap, now) {
  return valid(iap, target.iapIssuer, target.iapAudience, now) && synthetic(iap.sub);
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

module.exports = {target, consent, edge, accountOK, loginOK, synthetic, seconds, minute};
