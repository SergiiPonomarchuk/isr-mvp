'use strict';

// Use an empty disposable Firestore on 18089. Only projections are read from the sandbox on 8089.
const assert = require('node:assert/strict');
const {initializeApp, deleteApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');
const {makeSandbox, PROJECT, LEASE_MS} = require('../functions/sandbox/operations');

assert.equal(process.env.GCLOUD_PROJECT, PROJECT);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18089');
const app = initializeApp({projectId: PROJECT});
const db = getFirestore(app);
const auth = {uid: 'reader', token: {aud: PROJECT, iss: 'https://securetoken.google.com/' + PROJECT,
  firebase: {sign_in_provider: 'google.com'}, name: 'Test Reader'}};

async function projection(collection, fields) {
  const response = await fetch('http://127.0.0.1:8089/v1/projects/demo-isr-sandbox/databases/(default)/documents:runQuery', {
    method: 'POST', headers: {'content-type': 'application/json', authorization: 'Bearer owner'},
    body: JSON.stringify({structuredQuery: {from: [{collectionId: collection}],
      select: {fields: fields.map(fieldPath => ({fieldPath}))}}})
  });
  assert.equal(response.status, 200);
  return (await response.json()).map(({document}) => {
    const data = {};
    for (const [key, value] of Object.entries(document.fields ?? {})) {
      assert.ok('stringValue' in value || 'booleanValue' in value || 'integerValue' in value);
      data[key] = value.stringValue ?? value.booleanValue ?? Number(value.integerValue);
    }
    return {id: document.name.split('/').at(-1), data};
  });
}

async function main() {
  assert.equal((await db.listCollections()).length, 0, 'Start with an empty disposable emulator.');
  const users = await projection('users', ['displayName', 'sandboxEligible']);
  const members = await projection('microcommunity_members', ['user_id', 'microcommunity_id']);
  const publics = await projection('microcommunities', ['microcommunity_id', 'issue_id']);
  const topics = await projection('discussions', ['topic']);
  const actions = await projection('actions', ['uid', 'action_name', 'action_text', 'created_at']);
  assert.deepEqual([users.length, members.length, publics.length, topics.length, actions.length],
    [9150, 3295, 194, 194, 1188]);
  const byPublic = new Map(publics.map(row => [row.id, String(row.data.issue_id)]));
  const byUser = new Map();
  for (const {data} of members) {
    const id = String(data.user_id);
    if (!byUser.has(id)) byUser.set(id, new Set());
    byUser.get(id).add(byPublic.get(String(data.microcommunity_id)));
  }
  assert.equal(byUser.size, 571);
  const profileId = String(actions.find(row => byUser.has(String(row.data.uid))).data.uid);
  const expected = byUser.get(profileId);
  const topicId = [...expected][0];
  const other = topics.find(row => !expected.has(row.id));
  other.data.participants = [profileId]; // Deliberate disagreement. Never authorize via participants.
  for (const [collection, rows] of Object.entries({users, microcommunity_members: members,
    microcommunities: publics, discussions: topics, actions})) {
    for (let i = 0; i < rows.length; i += 400) {
      const batch = db.batch();
      for (const row of rows.slice(i, i + 400)) batch.create(db.collection(collection).doc(row.id), row.data);
      await batch.commit();
    }
  }
  const messages = db.collection('discussions').doc(topicId).collection('messages');
  const batch = db.batch();
  for (let i = 0; i < 26; i++) batch.create(messages.doc(String(100 + i)), {
    uid: profileId, text: String(i), timestamp: '2026-01-01', privateField: 'omit'});
  await batch.commit();

  let now = Date.now();
  const invoke = makeSandbox(db, () => now);
  const call = (command, fields = {}) => invoke(auth, {command, ...fields});
  const denied = code => error => error.code === code;
  await assert.rejects(invoke(null, {command: 'profiles'}), denied('unauthenticated'));
  const page = await call('profiles', {membersOnly: true});
  assert.equal(page.profiles.length, 20);
  const next = await call('profiles', {membersOnly: true, after: page.next});
  assert.ok(next.profiles.every(p => byUser.has(p.id) && p.id > page.next));
  const found = await call('profiles', {search: profileId});
  assert.equal(found.profiles.length, 1);
  const name = found.profiles[0].displayName.toUpperCase();
  assert.ok((await call('profiles', {search: name})).profiles.some(p => p.id === profileId));
  const {leaseId} = await call('adopt', {profileId});
  assert.equal((await call('profiles', {search: profileId})).profiles[0].available, false);
  const result = await call('history', {leaseId});
  assert.deepEqual(new Set(result.discussions.map(d => d.id)), expected);
  assert.ok(result.discussions.every(d => d.preview === false));
  assert.equal(result.actions.length, actions.filter(row => String(row.data.uid) === profileId).length);
  await assert.rejects(call('history', {leaseId, profileId}), denied('invalid-argument'));
  await assert.rejects(call('archive', {leaseId, topicId: other.id}), denied('permission-denied'));
  await assert.rejects(call('send', {leaseId, topicId, operationId: crypto.randomUUID(), text: 'blocked'}),
    denied('not-found'));
  const first = await call('archive', {leaseId, topicId});
  assert.deepEqual(Object.keys(first.messages[0]).sort(), ['text', 'timestamp', 'uid']);
  const last = await call('archive', {leaseId, topicId, after: first.next});
  assert.equal(last.next, null);
  assert.deepEqual([...first.messages, ...last.messages].map(row => row.text),
    Array.from({length: 26}, (_, i) => String(i)));
  await assert.rejects(invoke({...auth, uid: 'other'}, {command: 'archive', leaseId, topicId}),
    denied('failed-precondition'));
  now += LEASE_MS;
  await assert.rejects(call('archive', {leaseId, topicId, after: first.next}), denied('failed-precondition'));
  await assert.rejects(call('history', {leaseId}), denied('failed-precondition'));
  const empty = users.find(row => !byUser.has(row.id) && !actions.some(a => String(a.data.uid) === row.id));
  const lease = await call('adopt', {profileId: empty.id});
  assert.deepEqual(await call('history', {leaseId: lease.leaseId}), {actions: [], discussions: []});
  console.log('Passed roster search, membership, actions, paging, write denial, ownership, expiry and empty history.');
}

main().catch(error => {
  console.error(error.code, error.stack.split('\n').filter(line => line.includes(' at ')).slice(0, 4));
  process.exitCode = 1;
}).finally(() => deleteApp(app));
