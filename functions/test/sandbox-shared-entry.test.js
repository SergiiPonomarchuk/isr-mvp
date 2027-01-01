'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
process.env.NODE_PATH = [path.resolve(__dirname, '../node_modules'), process.env.NODE_PATH]
  .filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {PROJECT, trustedSandboxCommands, makeSandbox} = require('../sandbox/operations');
const {target, edge, accountOK, loginOK} = require('../../scripts/stage3/identity-contract');
const {sharedEntry} = require('../../scripts/stage3/shared-entry');
const {handle} = require('../../scripts/stage3/entry-worker');
const {score} = require('../../scripts/stage2/mr1-matching');

test('new shared binding rejects other projects and ports before any storage call', () => {
  const {GCLOUD_PROJECT, FIRESTORE_EMULATOR_HOST} = process.env;
  let calls = 0;
  try {
    for (const [project, host, dbProject] of [
      [PROJECT, '127.0.0.1:18169', target.project],
      [target.project, '127.0.0.1:18169', PROJECT],
      [PROJECT, '127.0.0.1:8080', PROJECT],
      [PROJECT, '127.0.0.1:18089', PROJECT],
      [PROJECT, '', PROJECT]
    ]) {
      process.env.GCLOUD_PROJECT = project;
      process.env.FIRESTORE_EMULATOR_HOST = host;
      const db = {projectId: dbProject, databaseId: target.database, collection() { calls++; }};
      assert.throws(() => sharedEntry(db, Date.now), {name: 'AssertionError'});
    }
    assert.equal(calls, 0);
    assert.throws(() => sharedEntry({projectId: PROJECT, databaseId: 'other'}, Date.now),
      /Unexpected sandbox database/);
    assert.throws(() => trustedSandboxCommands({projectId: target.project}), /Unexpected sandbox target/);
  } finally {
    for (const [k, value] of Object.entries({GCLOUD_PROJECT, FIRESTORE_EMULATOR_HOST})) {
      if (value === undefined) delete process.env[k];
      else process.env[k] = value;
    }
  }
});

test('legacy sandbox still requires its verified local issuer and rejects direct actor injection', async () => {
  const run = makeSandbox({projectId: PROJECT, collection: () => ({})});
  const actor = {uid: 'synthetic-a', name: 'Synthetic visitor', moderator: true};
  await assert.rejects(run(actor, {command: 'adopt', profileId: '1'}), {code: 'unauthenticated'});
  const token = {aud: target.authAudience, iss: target.authIssuer,
    firebase: {sign_in_provider: 'google.com'}, name: actor.name};
  await assert.rejects(run({...actor, token}, {command: 'session'}), {code: 'unauthenticated'});
});

test('sandbox scoring refuses missing and foreign embedding spaces before a query', async () => {
  const db = {projectId: PROJECT, collection() { throw Error('Unexpected database read'); }};
  for (const bundle of [null, {}, {embedding_space: 'foreign'}])
    await assert.rejects(score(db, {}, [], '', bundle), /offline scoring inputs/);
});

test('the two entry transports share token time, subject and account rules', () => {
  const now = 1800000001000, iat = Math.floor(now / 1000), uid = 'synthetic-a';
  const verified = {verified: true, iat, exp: iat + 60};
  const iap = {...verified, iss: target.iapIssuer, aud: target.iapAudience, sub: uid};
  const fb = {...verified, iss: target.authIssuer, aud: target.authAudience, auth_time: iat,
    provider: 'google.com', uid, name: 'Synthetic visitor', disabled: false, revoked: false};
  const grant = {uid, after: now - 1, state: 'active'};
  assert(edge(iap, now) && loginOK(fb, grant, now));
  assert(!edge({...iap, aud: 'wrong'}, now));
  assert(!loginOK(fb, {...grant, after: now}, now));
  assert(!accountOK({...fb, validAfter: iat + 1}, uid, now));
});

test('both worker types reject authority fields before dispatch', async () => {
  const {origin} = target;
  const req = {origin, method: 'POST', path: '/reader', top: true,
    headers: {host: new URL(origin).host, origin, 'content-type': 'application/json',
      'x-sandbox-csrf': 'test', 'x-sandbox-view': 'view'}};
  for (const field of ['project', 'actor', 'auth', 'grant', 'clock', 'ledger', 'path', 'collection']) {
    const result = await handle({...req, raw: JSON.stringify({command: 'session', [field]: 'x'})},
      async kind => { assert.equal(kind, 'session'); return {csrf: 'test', view: 'view'}; });
    assert.equal(result.status, 403);
  }
});
