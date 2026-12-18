'use strict';

// Run only on the disposable projection populated by verify_d2_history_browse.js.
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {initializeApp, deleteApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');
const {makeSandbox, PROJECT, LEASE_MS} = require('../functions/sandbox/operations');

assert.equal(process.env.GCLOUD_PROJECT, PROJECT);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18089');
const app = initializeApp({projectId: PROJECT});
const db = getFirestore(app);
let now = Date.now() + 2 * LEASE_MS;
const invoke = makeSandbox(db, () => now);
const denied = code => e => e.code === code;
async function adopt(profileId) {
  const actor = {uid: randomUUID(), token: {aud: PROJECT, iss: 'https://securetoken.google.com/' + PROJECT,
    name: 'Synthetic voter', firebase: {sign_in_provider: 'google.com'}}};
  const {leaseId} = await invoke(actor, {command: 'adopt', profileId});
  return (command, fields = {}) => invoke(actor, {command, leaseId, ...fields});
}

async function main() {
  const rounds = db.collection('sandboxRounds');
  const docs = (await rounds.get()).docs.filter(d => !d.get('followUp') && !d.get('revision'));
  assert.ok(docs.length > 0);
  const original = docs.sort((a,b) => a.get('members').length - b.get('members').length)[0];
  const sourceId = original.id;
  const source = db.collection('issues').doc(sourceId);
  const history = (await source.get()).data();
  const members = original.get('members');
  const outsider = (await db.collection('users').limit(150).get()).docs.find(d => !members.includes(d.id));
  const excluded = await adopt(outsider.id);
  await assert.rejects(excluded('round', {topicId: sourceId}), denied('permission-denied'));
  const voters = [];
  for (const uid of members) voters.push(await adopt(uid));
  const first = voters[0];
  const details = {topicId: sourceId, title: 'Repair the footbridge', description: 'Improve access',
    location: 'Bilim', options: [], operationId: randomUUID()};
  await assert.rejects(excluded('createFollowUp', details), denied('permission-denied'));
  await assert.rejects(first('createFollowUp', {...details, weights: {1: 1}}), denied('invalid-argument'));
  const created = await first('createFollowUp', details);
  assert.deepEqual(await first('createFollowUp', details), created);
  assert.ok((await first('history')).discussions.some(d => d.id === created.topicId));
  await assert.rejects(excluded('round', created), denied('permission-denied'));
  await first('post', {...created, text: 'Consider a ramp', operationId: randomUUID()});
  const read = topicId => first('round', {topicId});
  assert.equal((await read(created.topicId)).phase, 'chat');
  await assert.rejects(first('support', {...created, revision: 0, confirm: false,
    operationId: randomUUID()}), denied('failed-precondition'));
  await first('propose', {...created, revision: 0, label: 'Ramp', operationId: randomUUID()});
  await first('propose', {...created, revision: 1, label: 'Steps', operationId: randomUUID()});
  async function support(topicId, expected) {
    for (const voter of voters) {
      const state = await read(topicId);
      const fields = {topicId, revision: state.revision, operationId: randomUUID(), confirm: false};
      const response = await voter('support', fields);
      if (response.confirm) {
        assert.equal(response.confirm, expected);
        assert.ok(response.share >= 0.3 - 1e-9);
        assert.deepEqual(await read(topicId), state);
        await voter('support', {...fields, confirm: true});
        return;
      }
    }
    assert.fail('Threshold never reached');
  }
  await support(created.topicId, 'start_voting');
  await assert.rejects(first('post', {...created, text: 'Closed', operationId: randomUUID()}), denied('permission-denied'));
  for (const topicId of [sourceId, created.topicId]) {
    const open = await read(topicId);
    assert.equal(open.phase, 'voting');
    assert.equal(open.counted, 0);
    const fields = {topicId, revision: open.revision, operationId: randomUUID(), choice: 1};
    await assert.rejects(first('ballot', {...fields, choice: 2}), denied('invalid-argument'));
    await assert.rejects(first('ballot', {...fields, weight: 2}), denied('invalid-argument'));
    await first('ballot', fields);
    await first('ballot', fields);
    await assert.rejects(voters[1]('ballot', fields), denied('aborted'));
    for (const voter of voters) {
      const state = await read(topicId);
      await voter('ballot', {topicId, revision: state.revision, operationId: randomUUID(), choice: 0});
      if ((await read(topicId)).turnout >= 0.30) break;
    }
    await support(topicId, 'finish_voting');
    const result = await read(topicId);
    assert.equal(result.phase, 'approved');
    assert.equal(result.result.winner, 0);
    assert.equal(result.scores[1], 0);
    await assert.rejects(first('ballot', {...fields, revision: result.revision,
      operationId: randomUUID()}), denied('permission-denied'));
    assert.deepEqual(await read(topicId), result);
    assert.ok(!JSON.stringify(result).includes('Synthetic voter'));
  }
  assert.deepEqual((await source.get()).data(), history);
  const expired = await first('createFollowUp', {...details, operationId: randomUUID()});
  now += 40 * 86400000;
  await assert.rejects(first('round', created), denied('failed-precondition'));
  const next = await adopt(members[0]);
  assert.equal((await next('round', expired)).phase, 'inactive');
  const events = await db.collection('sandboxActivity').where('topicId','==',created.topicId).get();
  assert.ok(events.size > 4 && events.docs.every(d => d.get('displayName') === 'Synthetic voter'
    && d.get('accountUid') && d.get('profileId')));
  console.log('Passed two voting rounds, creation, membership, attribution, deadline, replay, stale writes, confirmation, freeze and historical preservation.');
}
main().catch(e => {console.error(e.code || e.name, e.stack.split('\n').filter(l => l.includes(' at ')).slice(0,4));
  process.exitCode = 1;}).finally(() => deleteApp(app));
