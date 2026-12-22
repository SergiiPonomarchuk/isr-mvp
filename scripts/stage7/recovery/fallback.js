'use strict';

const assert = require('node:assert/strict');
const {randomUUID, createHash} = require('node:crypto');
const {initializeApp, deleteApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');

const projectId = 'demo-isr-sandbox';
const primary = 'http://127.0.0.1:15128';
const fallback = 'http://127.0.0.1:15138';
assert.equal(process.env.GCLOUD_PROJECT, projectId);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18124');
const app = initializeApp({projectId});
const db = getFirestore(app);

async function pickProfile() {
  for (const id of ['1016', '8418', '1', '2', '3', '4', '5', '6', '7', '8']) {
    const [user, lease, overlay] = await db.getAll(
      db.doc('users/' + id), db.doc('sandboxProfileLeases/' + id), db.doc('sandboxProfileEdits/' + id)
    );
    if (user.get('sandboxEligible') && !lease.exists && !overlay.exists) return user;
  }
  throw Error('No unleased, unedited checkpoint profile in the fixture set');
}

async function snapshot(collection) {
  const rows = (await db.collection(collection).get()).docs.map(doc => [
    doc.id, doc.updateTime.seconds, doc.updateTime.nanoseconds
  ]);
  return createHash('sha256').update(JSON.stringify(rows)).digest('hex');
}

function post(origin, data, extra = {}) {
  assert([primary, fallback].includes(origin));
  return fetch(origin + '/reader', {method: 'POST', redirect: 'error',
    headers: {origin, 'content-type': 'application/json', ...extra}, body: JSON.stringify(data)});
}

async function enter(origin, cookieName) {
  const page = await fetch(origin + '/', {redirect: 'error'});
  assert.equal(page.status, 200);
  assert.match(await page.text(), /demo-isr-sandbox/);
  const response = await post(origin, {command: 'enter'});
  assert.equal(response.status, 200);
  const cookie = response.headers.get('set-cookie').split(';')[0];
  assert(cookie.startsWith(cookieName + '='));
  return {origin, cookie, view: (await response.json()).view};
}

function commands(session, cookies) {
  return async (command, fields = {}, status = 200) => {
    const response = await post(session.origin, {command, ...fields}, {
      cookie: cookies, 'x-sandbox-view': session.view
    });
    assert.equal(response.status, status, command + ' on port ' + new URL(session.origin).port);
    return response.json();
  };
}
async function profile(call, leaseId) {
  return (await call('dashboard', {leaseId})).profile;
}
async function save(call, leaseId, current, group, values) {
  const {source, revision} = current.edit;
  assert((await call('saveProfile', {
    leaseId, source, revision, group, values, operationId: randomUUID()
  })).saved);
}

async function run() {
  const original = await enter(primary, 'isr_recovery_primary');
  const alternate = await enter(fallback, 'isr_recovery_fallback');
  const cookies = original.cookie + '; ' + alternate.cookie;
  const a = commands(original, cookies);
  const b = commands(alternate, cookies);
  assert.notEqual(original.view, alternate.view);
  assert.equal((await a('identify')).view, original.view);
  assert.equal((await b('identify')).view, alternate.view);

  const user = await pickProfile();
  const profileId = user.id;
  const scope = ['sandboxAdoptions', 'sandboxProfileLeases', 'sandboxRounds'];
  const before = await Promise.all(scope.map(snapshot));
  const previousEdits = (await db.collection('sandboxProfileEdits').get()).docs;
  const edit = db.doc('sandboxProfileEdits/' + profileId);
  const nationality = 'Bilim recovery rehearsal';
  const values = 'Recovery rehearsal after checkpoint ' + randomUUID().slice(0, 8);

  let leaseId = (await a('adopt', {profileId})).leaseId;
  await b('adopt', {profileId}, 409);
  const current = await profile(a, leaseId);
  const demographics = Object.fromEntries(
    ['firstName', 'lastName', 'birthDate', 'gender'].map(name => [name, current[name] ?? ''])
  );
  await save(a, leaseId, current, 'demographics', {...demographics, nationality});
  await save(a, leaseId, await profile(a, leaseId), 'values', {values_description: values});

  const saved = await edit.get();
  assert.equal(saved.get('revision'), 2);
  const audit = db.collection('sandboxActivity').where('profileId', '==', profileId);
  const receipts = (await audit.get()).docs;
  assert.equal(receipts.length, 2);

  for (const [leave, arrive] of [[a, b], [b, a]]) {
    assert((await leave('release', {leaseId})).released);
    leaseId = (await arrive('adopt', {profileId})).leaseId;
    const visible = await profile(arrive, leaseId);
    assert.equal(visible.nationality, nationality);
    assert.equal(visible.values_description, values);
    assert.equal(visible.edit.revision, 2);
  }
  assert((await a('release', {leaseId})).released);
  await a('exit');
  await b('exit');

  const after = await edit.get();
  assert(saved.updateTime.isEqual(after.updateTime));
  assert.deepEqual(saved.data(), after.data());
  assert(user.updateTime.isEqual((await user.ref.get()).updateTime));
  const finalReceipts = (await audit.get()).docs;
  assert.deepEqual(finalReceipts.map(row => row.id), receipts.map(row => row.id));
  for (let i = 0; i < receipts.length; i++) {
    assert(receipts[i].updateTime.isEqual(finalReceipts[i].updateTime));
  }
  assert.deepEqual(await Promise.all(scope.map(snapshot)), before);
  for (const previous of previousEdits) {
    assert(previous.updateTime.isEqual((await previous.ref.get()).updateTime));
  }
  console.log(JSON.stringify({fallbackSwitch: 'passed', interface: 'preview HTTP endpoints',
    laterEdits: 2, auditReceipts: 2, recordVersionsPreserved: true, importedProfilePreserved: true,
    frozenRoundsPreserved: true, priorLeasesPreserved: true, previousEditsPreserved: previousEdits.length}));
}

run().catch(error => {
  console.error(error.stack);
  process.exitCode = 1;
}).finally(() => deleteApp(app));