'use strict';

// Only the local D2 sandbox is accepted. The default command performs read-only checks.
const assert = require('node:assert/strict');
const {initializeApp, deleteApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');
const {newRound} = require('../functions/sandbox/rounds');

async function seed(db, apply) {
  assert.equal(db.projectId, 'demo-isr-sandbox');
  assert.ok(['127.0.0.1:8089', '127.0.0.1:18089'].includes(process.env.FIRESTORE_EMULATOR_HOST));
  const [publics, members, topics, issues] = await Promise.all([
    db.collection('microcommunities').select('microcommunity_id', 'issue_id').get(),
    db.collection('microcommunity_members').select('microcommunity_id', 'user_id', 'isr_score').get(),
    db.collection('discussions').select('topic', 'isr_scores', 'status').get(),
    db.collection('issues').where('status', '==', 'in_process').select('isr_scores', 'options', 'ends').get()
  ]);
  assert.deepEqual([publics.size, members.size, topics.size, issues.size], [194, 3295, 194, 76]);
  const links = new Map(publics.docs.map(doc => [String(doc.get('microcommunity_id')), String(doc.get('issue_id'))]));
  const source = new Map(topics.docs.map(doc => [doc.id, doc.data()]));
  const weights = new Map();
  for (const row of members.docs) {
    const topic = links.get(String(row.get('microcommunity_id')));
    const uid = String(row.get('user_id'));
    assert.ok(source.has(topic) && /^[1-9]\d*$/.test(uid));
    if (!weights.has(topic)) weights.set(topic, {});
    const scores = weights.get(topic);
    assert.ok(!Object.hasOwn(scores, uid) && Number.isFinite(row.get('isr_score')) && row.get('isr_score') > 0);
    scores[uid] = row.get('isr_score');
  }
  for (const [id, topic] of source) assert.deepEqual(topic.isr_scores, weights.get(id));
  const rounds = db.collection('sandboxRounds');
  const now = Date.now();
  const rows = issues.docs.map(doc => {
    const topic = source.get(doc.id);
    assert.ok(topic.status === 'Voting' && doc.get('ends') === '2026-12-09');
    assert.deepEqual(doc.get('isr_scores'), weights.get(doc.id));
    const labels = doc.get('options').map(option => option.label);
    assert.ok(labels.length === 2 && labels.every(label => typeof label === 'string' && label.trim()));
    return {ref: rounds.doc(doc.id), data: newRound(doc.id, weights.get(doc.id), topic.topic, labels, now)};
  });
  const refs = rows.map(row => row.ref);
  const existing = await db.getAll(...refs);
  const missing = rows.filter((_, i) => !existing[i].exists);
  assert.ok(missing.length === 0 || missing.length === rows.length, 'Partial round set. Inspect before continuing.');
  if (apply && missing.length) {
    const batch = db.batch();
    for (const row of missing) batch.create(row.ref, row.data);
    await batch.commit();
    const saved = await db.getAll(...refs);
    saved.forEach((doc, i) => assert.deepEqual(doc.data(), rows[i].data));
  }
  existing.forEach((doc, i) => {
    if (!doc.exists) return;
    for (const field of ['sourceId', 'title', 'weights', 'options', 'followUp']) {
      assert.deepEqual(doc.get(field), rows[i].data[field]);
    }
  });
  console.log('Validated 194 publics, 3295 weights, 76 option sets. Existing:', 76 - missing.length,
    'Created and verified:', apply ? missing.length : 0);
}

if (require.main === module) {
  assert.equal(process.env.GCLOUD_PROJECT, 'demo-isr-sandbox');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8089');
  const app = initializeApp({projectId: 'demo-isr-sandbox'});
  seed(getFirestore(app), process.argv.length === 3 && process.argv[2] === '--create-only')
    .catch(error => {console.error('Sandbox round validation failed', error.code || error.name); process.exitCode = 1;})
    .finally(() => deleteApp(app));
}

module.exports = {seed};
