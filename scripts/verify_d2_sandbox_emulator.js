'use strict';

// Run with firebase.sandbox-emulator.json and demo-isr-sandbox only.
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {initializeApp} = require('firebase-admin/app');
const {getAuth} = require('firebase-admin/auth');
const {getFirestore} = require('firebase-admin/firestore');
const {PROJECT, ORIGIN} = require('../functions/sandbox/operations');

const dbHost = '127.0.0.1:8089';
const authHost = '127.0.0.1:9109';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, dbHost);
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, authHost);
assert.equal(process.env.GCLOUD_PROJECT, PROJECT);
const app = initializeApp({projectId: PROJECT});
const db = getFirestore(app);
const normal = getFirestore(initializeApp({projectId: 'demo-isr-normal'}, 'normal-proof'));
const topicId = 'd2-bilim';
const identity = name => ({
  sub: 'd2-fixture-' + name, email: 'd2-fixture-' + name + '@example.invalid',
  email_verified: true, name: 'Synthetic Visitor ' + name
});

async function google(name) {
  const response = await fetch('http://' + authHost + '/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo', {
    method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({
      requestUri: ORIGIN, returnSecureToken: true,
      postBody: new URLSearchParams({providerId: 'google.com', id_token: JSON.stringify(identity(name))}).toString()
    })
  });
  const result = await response.json();
  assert.equal(response.status, 200, result.error?.message);
  return {token: result.idToken, uid: result.localId};
}

async function call(user, data, origin = ORIGIN) {
  const response = await fetch('http://127.0.0.1:5019/' + PROJECT + '/us-central1/sandbox', {
    method: 'POST', headers: {
      origin, 'content-type': 'application/json',
      ...(user ? {authorization: 'Bearer ' + user.token} : {})
    }, body: JSON.stringify({data})
  });
  const value = await response.json();
  return value.error?.status ?? value.result;
}

async function direct(user, path, method = 'GET') {
  const response = await fetch('http://' + dbHost + '/v1/projects/' + PROJECT
    + '/databases/(default)/documents/' + path, {method,
    headers: {authorization: 'Bearer ' + user.token, 'content-type': 'application/json'},
    ...(method === 'PATCH' ? {body: JSON.stringify({fields: {text: {stringValue: 'refused'}}})} : {})
  });
  return response.status;
}

async function seed() {
  const batch = db.batch();
  const disc = db.collection('discussions').doc(topicId);
  const discussion = {title: 'Bilim workshop', status: 'discussion', sandboxPreview: true,
    microcommunity_id: 27, message_count: 1, last_message_timestamp: '2026-12-01T12:00:00.000Z'};
  batch.set(disc, discussion);
  batch.set(db.collection('issues').doc(topicId), {status: 'discussion', message_count: 1});
  batch.set(disc.collection('messages').doc('seed-message'), {
    uid: '1', text: 'Existing sandbox history', timestamp: '2026-12-01T12:00:00.000Z', marks: []
  });
  for (const [id, displayName] of [['1', 'Bilim Profile'], ['2', 'Andim Profile'], ['3', 'Outside Public']]) {
    batch.set(db.collection('users').doc(id), {displayName, sandboxEligible: true});
  }
  batch.set(db.collection('microcommunity_members').doc('m1'), {microcommunity_id: 27, user_id: 1});
  batch.set(db.collection('microcommunity_members').doc('m2'), {microcommunity_id: 27, user_id: '2'});
  await batch.commit();
  await normal.collection('users').doc('1').set({displayName: 'Normal isolation sentinel'});
}

async function main() {
  await seed();
  const [a, b, initialModerator] = await Promise.all([google('A'), google('B'), google('Moderator')]);
  await getAuth(app).setCustomUserClaims(initialModerator.uid, {sandboxModerator: true});
  const moderator = await google('Moderator');
  assert.equal(await call(null, {command: 'profiles'}), 'UNAUTHENTICATED');
  assert.equal(await call(a, {command: 'profiles'}, 'http://127.0.0.1:5000'), 'FAILED_PRECONDITION');
  assert.equal((await call(a, {command: 'profiles'})).profiles[0].displayName, 'Bilim Profile');
  assert.equal((await normal.collection('users').doc('1').get()).get('displayName'), 'Normal isolation sentinel');

  const replies = await Promise.all([a, b].map(user => call(user, {command: 'adopt', profileId: '1'})));
  const winner = replies.findIndex(reply => typeof reply === 'object');
  assert.notEqual(winner, -1);
  const holder = [a, b][winner];
  const other = [a, b][1 - winner];
  const adoption = replies[winner];
  assert.equal(replies[1 - winner], 'ALREADY_EXISTS');
  assert.equal(await call(holder, {command: 'adopt', profileId: '2'}), 'FAILED_PRECONDITION');
  assert.equal((await call(holder, {command: 'session'})).adoption.leaseId, adoption.leaseId);
  const renewed = await call(holder, {command: 'renew', leaseId: adoption.leaseId});
  assert.ok(renewed.expiresAt >= adoption.expiresAt);

  const data = {command: 'send', leaseId: adoption.leaseId, topicId, operationId: randomUUID(), text: 'Synthetic update'};
  assert.equal(await call(other, data), 'FAILED_PRECONDITION');
  assert.equal(await call(holder, {...data, displayName: 'Forged'}), 'INVALID_ARGUMENT');
  assert.equal(await call(holder, {...data, profileId: '2'}), 'INVALID_ARGUMENT');
  const sent = await call(holder, data);
  assert.match(sent.id, /^[a-f0-9]{64}$/);
  assert.deepEqual(await call(holder, data), sent);
  assert.equal(await call(holder, {...data, text: 'Changed retry'}), 'ALREADY_EXISTS');
  const disc = db.collection('discussions').doc(topicId);
  assert.equal((await disc.get()).get('message_count'), 2);
  const thread = await call(holder, {command: 'discussion', leaseId: adoption.leaseId, topicId});
  assert.deepEqual(thread.messages.map(message => message.text), ['Existing sandbox history', 'Synthetic update']);
  assert.equal(thread.messages[1].uid, '1');
  assert.ok(!JSON.stringify(thread).includes('Synthetic Visitor'));
  const auditPath = 'sandboxActivity/' + sent.id;
  const stored = (await db.doc(auditPath).get()).data();
  assert.equal(stored.accountUid, holder.uid);
  assert.match(stored.displayName, /^Synthetic Visitor [AB]$/);
  assert.equal(await direct(holder, auditPath), 403);
  assert.equal(await direct(moderator, auditPath), 403);
  assert.equal(await direct(holder, disc.path + '/messages/' + sent.id, 'PATCH'), 403);
  assert.equal(await call(holder, {command: 'audit', filter: 'accountUid', value: holder.uid}), 'PERMISSION_DENIED');
  assert.equal(await call(holder, {command: 'remove', id: sent.id}), 'PERMISSION_DENIED');
  assert.equal((await call(moderator, {command: 'audit', filter: 'displayName', value: stored.displayName})).records[0].id, sent.id);

  assert.deepEqual(await call(holder, {command: 'release', leaseId: adoption.leaseId}), {released: true});
  assert.equal(await call(holder, data), 'FAILED_PRECONDITION');
  const transferred = await call(other, {command: 'adopt', profileId: '1'});
  assert.notEqual(transferred.leaseId, adoption.leaseId);
  const actorSecond = await call(holder, {command: 'adopt', profileId: '3'});
  assert.equal(await call(holder, {command: 'discussion', leaseId: actorSecond.leaseId, topicId}), 'PERMISSION_DENIED');
  await db.collection('sandboxAdoptions').doc(other.uid).update({expiresAt: 1});
  await db.collection('sandboxProfileLeases').doc('1').update({expiresAt: 1});
  assert.equal(await call(other, {...data, leaseId: transferred.leaseId}), 'FAILED_PRECONDITION');
  await call(holder, {command: 'release', leaseId: actorSecond.leaseId});
  const reused = await call(holder, {command: 'adopt', profileId: '1'});
  assert.notEqual(reused.leaseId, transferred.leaseId);
  assert.deepEqual(await call(other, {command: 'release', leaseId: transferred.leaseId}), {released: false});
  assert.equal((await call(holder, {command: 'session'})).adoption.leaseId, reused.leaseId);

  const otherPost = await call(holder, {...data, leaseId: reused.leaseId, operationId: randomUUID(), text: 'Later visitor message'});
  assert.deepEqual(await call(moderator, {command: 'remove', id: sent.id}), {removed: true});
  assert.deepEqual(await call(moderator, {command: 'remove', id: sent.id}), {removed: false});
  assert.ok(!(await disc.collection('messages').doc(sent.id).get()).exists);
  assert.ok((await disc.collection('messages').doc('seed-message').get()).exists);
  assert.ok((await disc.collection('messages').doc(otherPost.id).get()).exists);
  assert.equal((await disc.get()).get('message_count'), 2);
  assert.equal((await disc.get()).get('last_message_text'), 'Later visitor message');
  assert.equal((await db.doc(auditPath).get()).get('removedBy'), moderator.uid);

  const page = await fetch(ORIGIN + '/');
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /Sign in with Google/);
  assert.doesNotMatch(html, /main\.js|maps\.google|openstreetmap|nominatim/);
  for (const path of ['/js/main.js', '/firebase-config.js']) {
    assert.equal((await fetch(ORIGIN + path)).status, 404);
  }
  console.log('Sandbox emulator accepted isolated sign-in, adoption races, attribution, rules refusal, and scoped moderation.');
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
