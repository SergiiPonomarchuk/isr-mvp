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

function decode(value) {
  if (value.arrayValue) return (value.arrayValue.values ?? []).map(decode);
  if (value.mapValue) return Object.fromEntries(Object.entries(value.mapValue.fields ?? {})
    .map(([k, v]) => [k, decode(v)]));
  if ('integerValue' in value) return Number(value.integerValue);
  if ('nullValue' in value) return null;
  return value.stringValue ?? value.booleanValue ?? value.doubleValue ?? value.timestampValue;
}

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
      data[key] = decode(value);
    }
    return {id: document.name.split('/').at(-1), data};
  });
}

async function main() {
  assert.equal((await db.listCollections()).length, 0, 'Start with an empty disposable emulator.');
  const users = await projection('users', ['displayName', 'sandboxEligible']);
  const members = await projection('microcommunity_members', ['user_id', 'microcommunity_id', 'isr_score']);
  const publics = await projection('microcommunities', ['microcommunity_id', 'issue_id']);
  const topics = await projection('discussions', ['topic','ends','status','isr_scores']);
  const issues = await projection('issues', ['status', 'ends', 'isr_scores', 'options', 'votes']);
  const {activeChat} = require('../functions/sandbox/participation');
  const issueMap = new Map(issues.map(row => [row.id, row.data]));
  assert.equal(topics.filter(t => activeChat(t.data, issueMap.get(t.id), false, Date.now())).length, 115);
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
  const chats = new Set(topics.filter(t => !t.data.status).map(t => t.id));
  assert.equal(chats.size, 115);
  const profileId = String(actions.find(row => [...(byUser.get(String(row.data.uid)) ?? [])]
    .some(id => chats.has(id))).data.uid);
  const expected = byUser.get(profileId);
  const topicId = [...expected].find(id => chats.has(id));
  const other = topics.find(row => !expected.has(row.id));
  other.data.participants = [profileId]; // Deliberate disagreement. Never authorize via participants.
  for (const [collection, rows] of Object.entries({users, microcommunity_members: members,
    microcommunities: publics, discussions: topics, issues, actions})) {
    for (let i = 0; i < rows.length; i += 400) {
      const batch = db.batch();
      for (const row of rows.slice(i, i + 400)) batch.create(db.collection(collection).doc(row.id), row.data);
      await batch.commit();
    }
  }
  await require('./seed_sandbox_rounds').seed(db, true);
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
  assert.deepEqual(Object.keys(first.messages[0]).sort(), ['id', 'reactions', 'text', 'timestamp', 'uid']);
  const last = await call('archive', {leaseId, topicId, after: first.next});
  assert.equal(last.next, null);
  assert.deepEqual([...first.messages, ...last.messages].map(row => row.text),
    Array.from({length: 26}, (_, i) => String(i)));
  await assert.rejects(invoke({...auth, uid: 'other'}, {command: 'archive', leaseId, topicId}),
    denied('failed-precondition'));
  const base = {topicId, leaseId};
  const moderator = {...auth, token: {...auth.token, sandboxModerator: true}};
  const mod = (command, fields) => invoke(moderator, {command, ...fields});
  const seedRef = db.collection('discussions').doc(topicId);
  const before = (await seedRef.get()).data();
  const seed = await messages.doc('100').get();
  assert.equal(first.active, true);
  assert.equal(first.messages[0].id, 'seed-100');
  const payload = {...base, text: 'Test visitor post', operationId: crypto.randomUUID()};
  await assert.rejects(call('post', {...payload, accountUid: 'fake'}), denied('invalid-argument'));
  await assert.rejects(call('post', {...payload, topicId: other.id}), denied('permission-denied'));
  await assert.rejects(call('post', {...payload, parentID: 'seed-missing'}), denied('not-found'));
  const posted = await call('post', payload);
  assert.deepEqual(await call('post', payload), posted);
  await assert.rejects(call('post', {...payload, text: 'changed'}), denied('already-exists'));
  const alternate = [...byUser].find(([id, set]) => id !== profileId && set.has(topicId));
  assert.ok(alternate);
  const visitor = {...auth, uid: 'second', token: {...auth.token, name: 'Second Visitor'}};
  const second = await invoke(visitor, {command: 'adopt', profileId: alternate[0]});
  const reply = await invoke(visitor, {command: 'post', leaseId: second.leaseId, topicId,
    text: 'Independent reply', parentID: posted.id, operationId: crypto.randomUUID()});
  await invoke(visitor, {command: 'release', leaseId: second.leaseId});
  await call('post', {...base, text: 'Answer to seed', parentID: 'seed-100', operationId: crypto.randomUUID()});
  const react = (type, add, messageId = posted.id) =>
    call('react', {...base, type, add, messageId, operationId: crypto.randomUUID()});
  const original = await react('good', true, 'seed-100');
  assert.equal((await call('archive', base)).messages[0].reactions[0].count, 1);
  await react('good', false, 'seed-100');
  const replacement = await react('good', true, 'seed-100');
  assert.equal((await mod('remove', original)).removed, false);
  assert.equal((await call('archive', base)).messages[0].reactions[0].count, 1);
  assert.equal((await mod('remove', replacement)).removed, true);
  const mark = await react('good', true);
  await react('funny', true);
  await assert.rejects(react('flood', true), denied('invalid-argument'));
  await assert.rejects(react('other', true), denied('invalid-argument'));
  const thread = await call('thread', base);
  assert.equal(thread.messages.length, 3);
  assert.ok(!JSON.stringify(thread).includes('Test Reader'));
  assert.equal(thread.messages.find(m => m.id === reply.id).quote, payload.text);
  const filter = {filter: 'profileId', value: profileId};
  await assert.rejects(call('audit', filter), denied('permission-denied'));
  const audit = (await mod('audit', filter)).records;
  assert.ok(audit.every(row => row.accountUid === auth.uid && row.displayName === auth.token.name));
  assert.equal(audit.find(r => r.id === posted.id).content, payload.text);
  await assert.rejects(call('remove', posted), denied('permission-denied'));
  assert.equal((await mod('remove', mark)).removed, true);
  assert.equal((await mod('remove', posted)).removed, true);
  assert.equal((await mod('remove', posted)).removed, false);
  const redacted = await call('thread', base);
  assert.ok(!JSON.stringify(redacted).includes(payload.text));
  assert.equal(redacted.messages.find(m => m.id === reply.id).quote, 'Removed message');
  await assert.rejects(react('good', true), denied('not-found'));
  const close = {...base, operationId: crypto.randomUUID()};
  await assert.rejects(call('closeThread', close), denied('permission-denied'));
  const closed = await mod('closeThread', close);
  assert.deepEqual(await mod('closeThread', close), closed);
  assert.equal((await call('archive', base)).active, false);
  await assert.rejects(call('post', {...payload, operationId: crypto.randomUUID()}), denied('permission-denied'));
  await assert.rejects(react('good', true, 'seed-100'), denied('permission-denied'));
  assert.deepEqual(await call('thread', base), redacted);
  assert.deepEqual((await seedRef.get()).data(), before);
  assert.deepEqual((await seed.ref.get()).data(), seed.data());
  const frozen = topics.find(row => expected.has(row.id) && row.data.status === 'Voting');
  if (frozen) await assert.rejects(call('post', {...payload, topicId: frozen.id}), denied('permission-denied'));
  console.log('Passed participation, attribution, reactions, moderation, manual closure and seed preservation.');
  now += LEASE_MS;
  await assert.rejects(call('thread', base), denied('failed-precondition'));
  await assert.rejects(call('post', payload), denied('failed-precondition'));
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
