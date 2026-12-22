'use strict';

const assert = require('node:assert/strict');
const {WIDTHS} = require('../../functions/contribution-items');
const {rubric, snapshots} = require('../../functions/sandbox/contribution');

const title = 'Bilim library entrance evening access';
const description = 'Set a maintenance plan for the library entrance path and its evening lights.';
const effects = [
  {item: '3.1.1.a', reason: 'The recorded repair lit the formerly dark section of the walkway. The second hazard remains open.'},
  {item: '3.2.1.b', reason: 'The task established the person responsible for weekly checks of the repaired lamp.'}
];

async function prepare(db) {
  assert.equal(process.env.GCLOUD_PROJECT, 'demo-isr-sandbox');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18089');
  assert((await db.doc('discussions/stage4-public').get()).exists, 'Load the Stage 7 disposable fixture first.');
  assert.equal((await db.collection('sandboxContributionReviews').count().get()).data().count, 0);
  const domains = Array(10).fill(null);
  const items = WIDTHS.map(width => Array(width).fill(null));
  for (const {item} of effects) {
    const domain = rubric.item_ids.findIndex(ids => ids.includes(item));
    assert(domain >= 0);
    domains[domain] = 80;
    items[domain][rubric.item_ids[domain].indexOf(item)] = 80;
  }
  const values = {version: '1.0', domains,
    items: Object.fromEntries(items.map((group, i) => ['d' + (i + 1), group]))};
  // Control matching and alignment on the copy before the visitor starts.
  const writer = db.batch();
  for (const [id, latitude] of [['1016', 47.594], ['8418', 47.5942], ['1', 47.5939]]) {
    writer.update(db.doc('users/' + id), {
      geography: [{type: 'home', place: 'Bilim', geo: [latitude, 7.614]}],
      skills: [], socialRelations: [], values_taxonomy: values
    });
  }
  await writer.commit();
}

async function recorded(page, command, action) {
  const [response] = await Promise.all([
    page.waitForResponse(reply => {
      const req = reply.request();
      return req.method() === 'POST' && new URL(req.url()).pathname === '/reader' &&
        req.postDataJSON()?.command === command;
    }),
    action()
  ]);
  assert.equal(response.status(), 200, command);
  return response.json();
}

async function home(visitor) {
  await visitor.page.reload();
  await visitor.frame.locator('.summary-link').first().waitFor();
  await visitor.frame.locator('#section-modal-overlay.active').waitFor({state: 'hidden'});
}

async function openSection(visitor, key) {
  const link = visitor.frame.locator('#menu [data-section=' + key + ']');
  if (!(await link.isVisible())) await visitor.frame.locator('#menu-button').click();
  await link.click();
}

async function profileSaves(db, visitor, shot) {
  const base = db.doc('users/1016');
  const before = await base.get();
  const nationality = 'Bilim demo resident';
  const values = 'I value well-lit public routes and clear responsibility for their maintenance.';

  const profileEdit = async () => {
    await visitor.get('button[data-decision]').first().click();
    await visitor.frame.locator('dialog [name=nationality]').fill(nationality);
    assert((await recorded(visitor.page, 'saveProfile', () =>
      visitor.frame.locator('dialog').getByRole('button', {name: 'Save', exact: true}).click()
    )).saved);
    await visitor.get('li').filter({hasText: 'Nationality: ' + nationality}).waitFor();
    await shot(visitor.page, 'bilim-profile-saved');
  };
  await openSection(visitor, 'profile');
  await profileEdit();
  await home(visitor);

  await openSection(visitor, 'values');
  await visitor.get('#values-edit-btn').click();
  await visitor.get('#values-textarea').fill(values);
  assert((await recorded(visitor.page, 'saveProfile', () => visitor.get('#values-save-btn').click())).saved);
  await visitor.get('#values-text-display').filter({hasText: values}).waitFor();
  await visitor.get('#values-view-mode').filter({hasText: 'Imported vector only'}).waitFor();
  await shot(visitor.page, 'bilim-values-saved');

  // Reload from storage and re-open both sections, independent of save-time iframe state.
  await home(visitor);
  await openSection(visitor, 'profile');
  await visitor.get('li').filter({hasText: 'Nationality: ' + nationality}).waitFor();
  await home(visitor);
  await openSection(visitor, 'values');
  await visitor.get('#values-text-display').filter({hasText: values}).waitFor();

  const overlay = await db.doc('sandboxProfileEdits/1016').get();
  assert.equal(overlay.get('revision'), 2);
  assert.equal(overlay.get('sections.demographics.nationality'), nationality);
  assert.equal(overlay.get('sections.values.values_description'), values);
  assert(before.updateTime.isEqual((await base.get()).updateTime));
  assert.equal((await db.collection('sandboxActivity').where('kind', '==', 'profile.save').count().get()).data().count, 2);
  await home(visitor);
  console.log('Profile and Values browser saves verified after reload at revision 2.');
}

async function check(visitor, shot, reviewed) {
  await home(visitor);
  await visitor.section('chat');
  await visitor.get('#chat-new-topic-btn').click();
  await visitor.get('.topic-new-title-input').fill(title);
  await visitor.get('.topic-form-textarea').fill(description);
  await visitor.frame.getByLabel('Fictional city').selectOption('Bilim');
  const result = await recorded(visitor.page, 'checkMr1', () => visitor.get('#create-check-btn').click());
  assert.equal(result.contribution, reviewed);
  assert.equal(result.memberCount, 3);
  assert.equal(result.rows.length, 3);
  if (reviewed) {
    await visitor.frame.getByText(/Reviewed Contribution included/).waitFor();
  } else {
    await visitor.frame.getByText(/Offline MR1.*screened/).waitFor();
  }
  await visitor.get('#create-results-members-block').scrollIntoViewIfNeeded();
  await shot(visitor.page, reviewed ? 'bilim-later-public-after' : 'bilim-later-public-before');
  return result;
}

async function review(visitor, box) {
  await box.getByPlaceholder('Observed outcome, affected people and basis for the measurements')
    .fill('Synthetic check at dusk: the repaired lamp lit the dark section. A named maintainer accepted weekly checks. One of two hazards was resolved. The work log records two hours.');
  for (const [index, value] of ['2', '2', '2', '1', '0.5'].entries()) {
    await box.locator('input').nth(index).fill(value);
  }
  for (const [index, effect] of effects.entries()) {
    await visitor.button('Add effect').click();
    const item = box.getByLabel('Taxonomy item', {exact: true}).nth(index);
    assert.equal(await item.locator('option').count(), 146);
    await item.selectOption(effect.item);
    await box.getByLabel('Signed effect', {exact: true}).nth(index).selectOption('40');
    await box.getByPlaceholder('How the observed action supports this item and score').nth(index).fill(effect.reason);
  }
}

async function publish(db, visitor, baseline, after, frozen) {
  const order = rows => rows.map(row => ({uid: row.uid, R: row.R, cohort: row.cohort}))
    .sort((a, b) => a.uid.localeCompare(b.uid));
  assert.deepEqual(order(after.rows), order(baseline.rows));
  assert.notEqual(baseline.draftId, after.draftId);
  const [beforeDraft, afterDraft] = await db.getAll(
    db.doc('sandboxIssueDrafts/' + baseline.draftId), db.doc('sandboxIssueDrafts/' + after.draftId)
  );
  assert.deepEqual(beforeDraft.get('input'), afterDraft.get('input'));
  assert.deepEqual(beforeDraft.get('bundle'), afterDraft.get('bundle'));
  assert.equal(beforeDraft.get('populationHash'), afterDraft.get('populationHash'));
  assert.equal(beforeDraft.get('contributionHash'), null);
  assert(afterDraft.get('contributionHash'));
  assert(after.rows.some(row => row.weight !== baseline.rows.find(previous => previous.uid === row.uid).weight));
  if (after.related.length) {
    await visitor.frame.getByLabel('I reviewed the related titles and this issue is distinct.').check();
  }
  const published = await recorded(visitor.page, 'createMr1', () => visitor.get('#create-submit-btn').click());
  assert(published.topicId);
  await visitor.get('.topic-detail-title').filter({hasText: title}).waitFor();
  const round = (await db.doc('sandboxRounds/' + published.topicId).get()).data();
  const binding = await db.doc(snapshots + '/' + published.topicId).get();
  assert(binding.exists);
  assert.equal(binding.get('reviews').length, 1);
  assert.equal(binding.get('reviews')[0].profileId, '8418');
  const oldTotal = baseline.rows.reduce((total, row) => total + row.weight, 0);
  const newTotal = after.rows.reduce((total, row) => total + row.weight, 0);
  const summary = [];
  for (const row of [...after.rows].sort((a, b) => a.uid.localeCompare(b.uid))) {
    const previous = baseline.rows.find(item => item.uid === row.uid);
    const member = await db.doc('microcommunity_members/' + published.topicId + '_' + row.uid).get();
    assert.equal(round.weights[row.uid], row.weight);
    summary.push({profile: row.uid, C: member.get('contribution_score'), before: previous.weight,
      after: row.weight, beforeShare: 100 * previous.weight / oldTotal, afterShare: 100 * row.weight / newTotal});
  }
  const assignee = summary.find(row => row.profile === '8418');
  assert(assignee.C > 0);
  assert(assignee.afterShare > assignee.beforeShare);
  assert(frozen.updateTime.isEqual((await frozen.ref.get()).updateTime));
  console.log(JSON.stringify({bilimDemo: 'passed', sameInputAndPublic: true, reviewEffects: effects.map(x => x.item),
    laterPublic: summary, earlierWinner: frozen.get('result.winner'), earlierResultPreserved: true}));
}

module.exports = {prepare, profileSaves, check, review, publish};
