'use strict';

// Run after verify_sandbox_voting.js on the disposable projection only.
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {initializeApp, deleteApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');
const {makeSandbox, PROJECT, LEASE_MS} = require('../functions/sandbox/operations');

assert.equal(process.env.GCLOUD_PROJECT, PROJECT);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18089');
const app = initializeApp({projectId: PROJECT});
const db = getFirestore(app);
let now = Date.now();
const invoke = makeSandbox(db, () => now);
const denied = code => e => e.code === code;

async function adopt(profileId) {
  const actor = {uid: randomUUID(), token: {aud: PROJECT, iss: 'https://securetoken.google.com/' + PROJECT,
    name: 'Synthetic coordinator', firebase: {sign_in_provider: 'google.com'}}};
  const {leaseId} = await invoke(actor, {command: 'adopt', profileId});
  return (command, fields = {}) => invoke(actor, {command, leaseId, ...fields});
}

async function main() {
  // The voting rehearsal advances its clock. Start beyond earlier disposable test leases.
  const latest = await db.collection('sandboxProfileLeases').orderBy('expiresAt', 'desc').limit(1).get();
  if (!latest.empty) now = Math.max(now, latest.docs[0].get('expiresAt') + 1);
  const rounds = db.collection('sandboxRounds');
  const approved = await rounds.where('phase', '==', 'approved').get();
  const original = approved.docs.find(d => !d.get('followUp'));
  const follow = approved.docs.find(d => d.get('followUp'));
  assert.ok(original && follow);
  const seed = db.collection('issues').doc(original.id);
  const saved = (await seed.get()).data();
  const members = original.get('members');
  const [alice, bob] = members;
  const outsider = (await db.collection('users').limit(150).get()).docs.find(d => !members.includes(d.id));
  const a = await adopt(alice), b = await adopt(bob), c = await adopt(outsider.id);
  const topicId = original.id;
  const initial = {topicId, operationId: randomUUID(), step: 'Inspect bridge', assignee: bob, deadline: '2027-06-01'};
  await assert.rejects(c('todo', {topicId}), denied('permission-denied'));
  await assert.rejects(c('addTask', initial), denied('permission-denied'));
  await assert.rejects(a('addTask', {...initial, assignee: outsider.id}), denied('invalid-argument'));
  await assert.rejects(a('addTask', {...initial, profileId: bob}), denied('invalid-argument'));
  await assert.rejects(a('addTask', {...initial, deadline: '2027-02-30'}), denied('invalid-argument'));
  const voting = (await rounds.where('phase', '==', 'voting').limit(1).get()).docs[0];
  const third = voting.get('members').find(id => ![alice,bob,outsider.id].includes(id));
  const other = await adopt(third);
  await assert.rejects(other('addTask', {...initial, topicId: voting.id}), denied('failed-precondition'));
  const created = await a('addTask', initial);
  assert.deepEqual(await a('addTask', initial), created);
  await assert.rejects(a('addTask', {...initial, step: 'Different'}), denied('already-exists'));
  const task = async () => (await a('todo', {topicId})).tasks.find(t => t.id === created.taskId);
  const change = {topicId, ...created, operationId: randomUUID(), revision: 0, progress: 45, results: 'Half surveyed'};
  await assert.rejects(a('progressTask', change), denied('permission-denied'));
  await assert.rejects(b('progressTask', {...change, progress: 100}), denied('invalid-argument'));
  await assert.rejects(b('progressTask', {...change, topicId: follow.id}), denied('not-found'));
  await b('progressTask', change);
  await assert.rejects(b('progressTask', {...change, operationId: randomUUID()}), denied('aborted'));
  assert.equal((await task()).progress, 45);
  const transfer = {topicId, ...created, operationId: randomUUID(), revision: 1, assignee: alice};
  await b('assignTask', transfer);
  const done = {topicId, ...created, operationId: randomUUID(), revision: 2, results: 'Inspection complete'};
  await assert.rejects(b('completeTask', done), denied('permission-denied'));
  await a('completeTask', done);
  const finished = await task();
  assert.equal(finished.status, 'done');
  assert.ok(finished.completedAt && finished.progress === 100);
  await assert.rejects(a('progressTask', {...change, revision: 3, operationId: randomUUID()}), denied('failed-precondition'));
  await a('reopenTask', {topicId, ...created, revision: 3, operationId: randomUUID()});
  assert.equal((await task()).status, 'pending');
  const board = await a('todo', {topicId});
  assert.ok(!JSON.stringify(board).includes('Synthetic coordinator'));
  const events = await db.collection('sandboxActivity').where('taskId', '==', created.taskId).get();
  assert.equal(events.size, 5);
  assert.ok(events.docs.every(row => row.get('accountUid') && row.get('displayName') === 'Synthetic coordinator'));
  assert.deepEqual((await original.ref.get()).data(), original.data());
  assert.deepEqual((await seed.get()).data(), saved);
  now += LEASE_MS;
  await assert.rejects(a('todo', {topicId}), denied('failed-precondition'));
  await assert.rejects(a('completeTask', done), denied('failed-precondition'));
  console.log('Passed eligibility, lease, assignment, replay, progress, transfer, completion, reopening, audit and frozen data checks.');
}
main().catch(e => {console.error(e.code || e.name, e.stack.split('\n').filter(l => l.includes(' at ')).slice(0,4));
  process.exitCode = 1;}).finally(() => deleteApp(app));
