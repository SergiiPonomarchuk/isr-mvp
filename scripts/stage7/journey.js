'use strict';

const assert = require('node:assert/strict');
const {once} = require('node:events');
const path = require('node:path');
const {chromium} = require('playwright');
const {initializeApp, deleteApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');
const {server} = require('../stage2/server');
const demo = process.argv.includes('--bilim-demo') ? require('./bilim-demo') : null;

const projectId = 'demo-isr-sandbox';
const origin = 'http://127.0.0.1:15118';
const reference = 'http://127.0.0.1:5028';
assert.equal(process.env.GCLOUD_PROJECT, projectId);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18089');
const app = initializeApp({projectId});
const db = getFirestore(app);
const denied = [];
const errors = [];
const grants = new Set();
const measurements = [];
let requests = 0;
let transactionRows = 0;
const measuredDb = new Proxy(db, {get(target, key) {
  if (key !== 'runTransaction') return Reflect.get(target, key);
  return (fn, options) => target.runTransaction(tx => fn(new Proxy(tx, {get(tr, method) {
    if (!['get', 'getAll'].includes(method)) return Reflect.get(tr, method);
    return async (...args) => {
      const result = await tr[method](...args);
      transactionRows += Array.isArray(result) ? result.length : result.size ?? 1;
      return result;
    };
  }})), options);
}});

async function pageFor(browser, viewport, allowed) {
  const page = await browser.newPage({viewport, timezoneId: 'UTC'});
  page.setDefaultTimeout(11000);
  page.on('pageerror', error => errors.push(error.message.slice(0, 120)));
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin === allowed) {
      if (allowed === origin && route.request().method() === 'POST') requests++;
      return route.continue();
    }
    denied.push('Unexpected browser origin');
    return route.abort();
  });
  return page;
}

const shot = async (page, name) => {
  if (process.env.STAGE_SHOTS) {
    await page.screenshot({path: path.join(process.env.STAGE_SHOTS, name + '.png'), animations: 'disabled'});
  }
};
const desktop = {width: 1366, height: 900};
const mobile = {width: 390, height: 844};
const elapsed = since => Math.round(performance.now() - since);
const assertLayout = async locator => {
  const width = await locator.evaluate(body => [body.clientWidth, body.scrollWidth]);
  assert(width[1] <= width[0] + 2, 'Unexpected horizontal overflow');
};

async function baseline(browser, viewport, exportFixture = false) {
  const page = await pageFor(browser, viewport, reference);
  try {
    await page.goto(reference);
    await page.click('#signin');
    await page.selectOption('#profiles', '101');
    const start = performance.now();
    await page.click('#adopt');
    await page.locator('.summary-link').first().waitFor();
    measurements.push({path: 'stage1', width: viewport.width, adoptToSummaryMs: elapsed(start)});
    await assertLayout(page.locator('body'));
    await shot(page, 'stage1-dashboard-' + viewport.width);
    if (exportFixture) {
      const fixture = await page.evaluate(async () => {
        const storage = window.stage.reader.firestore();
        const groups = ['users', 'discussions', 'issues', 'microcommunities', 'microcommunity_members',
          ...['square', 'library', 'bridge', 'garden'].map(topic => 'discussions/' + topic + '/messages')];
        const rows = [];
        for (const group of groups) {
          for (const row of (await storage.collection(group).get()).docs) {
            const data = row.data();
            const id = group === 'microcommunities' ? data.microcommunity_id : row.id;
            if (group === 'users') data.sandboxEligible = true;
            if (group === 'microcommunities') data.member_count = 2;
            rows.push([group + '/' + id, data]);
          }
        }
        return rows;
      });
      return fixture;
    }
  } finally {
    await page.context().close();
  }
}

async function visitor(browser, id, viewport, moderator = false) {
  const page = await pageFor(browser, viewport, origin);
  await page.goto(origin);
  await page.click('#signin');
  await page.fill('#search', id);
  await page.selectOption('#profiles', id);
  const start = performance.now();
  const beforeReads = transactionRows;
  const beforeRequests = requests;
  await page.click('#adopt');
  const frame = page.frameLocator('#reader');
  await frame.locator('.summary-link').first().waitFor();
  measurements.push({path: 'integrated', width: viewport.width, adoptToSummaryMs: elapsed(start),
    requests: requests - beforeRequests, transactionRows: transactionRows - beforeReads});
  const button = name => frame.getByRole('button', {name, exact: true});
  const menu = async name => {
    await frame.locator('#menu-button').click();
    await frame.getByText(name, {exact: true}).click();
  };
  if (moderator) {
    await menu('Visitor reference');
    const ref = await frame.locator('dialog p').first().innerText();
    assert.match(ref, /^[a-f0-9]{24}$/);
    grants.add(ref);
    await button('Done').click();
    await page.reload();
    await frame.locator('#menu-button').waitFor();
  }
  await assertLayout(frame.locator('body'));
  const get = selector => frame.locator('#section-modal-body ' + selector);
  return {page, frame, get, button, menu,
    section: name => frame.locator('.dash-card[data-section=' + name + ']').click(),
    close: async () => {await page.keyboard.press('Escape'); await page.keyboard.press('Escape');},
    decision: name => frame.locator('dialog[open]').getByRole('button', {name, exact: true}).click(),
    open: async (section, topic) => {
      await frame.locator('.dash-card[data-section=' + section + ']').click();
      await get('[data-topic-id="' + topic + '"]').click();
    }
  };
}

async function compareMatchedDashboards(browser) {
  const rows = await baseline(browser, desktop, true);
  await baseline(browser, mobile);
  assert(rows.length > 0);
  const batch = db.batch();
  for (const [name, data] of rows) batch.create(db.doc(name), data);
  await batch.commit();
  for (const viewport of [desktop, mobile]) {
    const sample = await visitor(browser, '101', viewport);
    await sample.frame.locator('.dash-card[data-section=chat]').waitFor();
    assert.match(await sample.frame.locator('.dash-card[data-section=chat]').innerText(),
      /Shade trees for Bilim Square/);
    await shot(sample.page, 'integrated-matched-dashboard-' + viewport.width);
    await sample.menu('Release profile');
    await sample.page.locator('#profiles').waitFor();
    await sample.page.context().close();
  }
  assert.deepEqual(denied, []);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({matchedDashboard: 'passed', sourceRows: rows.length, measurements}));
}

async function run() {
  if (demo) await demo.prepare(db);
  const site = server(measuredDb, ref => grants.has(ref)).listen(15118, '127.0.0.1');
  await once(site, 'listening');
  const browser = await chromium.launch({executablePath: process.env.STAGE_CHROME});
  try {
    if (process.argv.includes('--matched-dashboard')) return await compareMatchedDashboards(browser);
    if (!demo) {
      await baseline(browser, desktop);
      await baseline(browser, mobile);
    }
    const a = await visitor(browser, '1016', desktop);
    if (demo) await demo.profileSaves(db, a, shot);
    await shot(a.page, 'integrated-dashboard-1366');
    const b = await visitor(browser, '8418', mobile);
    await shot(b.page, 'integrated-dashboard-390');
    const m = await visitor(browser, '1', desktop, true);
    await a.section('chat');
    await a.get('#chat-new-topic-btn').click();
    await a.button('Create follow-up').click();
    await a.frame.locator('#follow-source').selectOption('stage4-public');
    await a.frame.locator('#follow-title').fill(demo ? 'Bilim walkway lighting' : 'Stage 7 Bilim lighting');
    await a.frame.locator('#follow-description').fill('Check visibility along the path.');
    await a.button('Create discussion').click();
    await a.get('#round-support:disabled').waitFor();
    const topic = await a.frame.locator('#section-modal-body').getAttribute('data-active-topic-id');
    const round = db.doc('sandboxRounds/' + topic);
    const thread = db.doc('sandboxThreads/' + topic);
    await b.page.reload();
    await b.open('chat', topic);
    await b.get('[data-chat-compose].topic-send-btn:enabled').waitFor();

    const label = 'Synthetic lighting evidence';
    const writeStart = performance.now();
    const postRequests = requests;
    const postReads = transactionRows;
    await a.get('.topic-input-row input').fill(label);
    await a.get('.topic-send-btn').evaluate(button => {button.click(); button.click();});
    const message = visitor => visitor.get('.topic-message-card').filter({hasText: label});
    await message(b).waitFor();
    const sent = (await thread.collection('posts').get()).docs.filter(doc => doc.get('text') === label);
    assert.equal(sent.length, 1);
    measurements.push({path: 'integrated', action: 'send to other visitor visible',
      elapsedMs: elapsed(writeStart), requests: requests - postRequests,
      transactionRows: transactionRows - postReads});
    await message(b).locator('.reply-btn').click();
    await b.get('.topic-input-row input').fill('Synthetic reply stays visible');
    await b.get('.topic-send-btn').click();
    await a.get('.topic-message-card').filter({hasText: 'Synthetic reply stays visible'}).waitFor();
    await message(b).locator('.react-toggle-btn').click();
    await message(b).locator('[data-reaction=good]').click();
    await message(a).getByText('good 1').waitFor();

    await m.menu('Moderation');
    await m.frame.getByLabel('Profile ID').fill('1016');
    await m.button('Find activity').click();
    await m.frame.locator('dialog article').filter({hasText: 'thread.post'})
      .getByRole('button', {name: 'Preview correction', exact: true}).click();
    await m.frame.getByLabel('Correction reason').fill('Stage 7 synthetic correction');
    await m.button('Confirm correction').click();
    await a.get('.topic-message-card').filter({hasText: '[Removed]'}).waitFor();
    assert.equal(await a.get('.topic-message-card').filter({hasText: 'Synthetic reply stays visible'}).count(), 1);
    await m.button('Done').click();

    await a.get('#propose-option-btn').click();
    for (const [field, value] of Object.entries({title: 'Light the path', budget: '100', funding: 'Parks'})) {
      await a.frame.locator('#proposal-' + field + '-input').fill(value);
    }
    await a.frame.locator('#step-desc-input').fill(demo ? 'Repair a walkway lamp and assign weekly checks' : 'Check the wiring');
    await a.frame.locator('#step-leader-select').selectOption('8418');
    await a.frame.locator('#add-step-btn').click();
    await a.frame.locator('#proposal-submit-btn').click();
    await a.get('#round-support:enabled').click();
    await a.decision('Confirm');
    await a.get('input[name=voting-option]').first().check();
    await a.button('Vote').click();
    await a.decision('Confirm');
    await a.get('#decision-panel').filter({hasText: 'ISR turnout 30.0%'}).waitFor();
    await a.get('#round-support').click();
    await a.decision('Confirm');
    await a.get('#decision-panel').filter({hasText: 'Frozen winner'}).waitFor();
    const frozenSource = await round.get();
    const frozen = frozenSource.get('result');
    assert.equal(frozen.winner, 0);
    assert.deepEqual((await round.get()).get('ballots'), {'1016': 0});
    await shot(a.page, 'integrated-frozen');

    await b.page.reload();
    await b.open('tasks', topic);
    const task = b.get('.task-item-card').first();
    await task.locator('[type=number]').fill('70');
    await task.locator('[placeholder="Progress note"]').fill(demo ? 'Lamp repaired, tested at dusk, and maintenance owner assigned' : 'Wiring inspected');
    await b.button('Save progress').click();
    await b.get('.task-item-card[data-revision="1"]').waitFor();
    await task.locator('.task-status-checkbox').click();
    await b.get('.task-item-card[data-revision="2"]').waitFor();
    assert.match(await b.get('.task-tools').innerText(), /1 of 1 tasks complete/);
    await shot(b.page, 'integrated-completed-mobile');

    const control = demo ? await demo.check(a, shot, false) : null;
    await m.page.reload();
    await m.open('tasks', topic);
    await m.button('Review Contribution').click();
    const box = m.frame.locator('.contribution-dialog');
    if (demo) {
      await demo.review(m, box);
    } else {
      await box.getByPlaceholder('Observed outcome, affected people and basis for the measurements')
        .fill('Fictional acceptance case with a documented affected area.');
      for (let i = 0; i < 5; i++) await box.locator('input').nth(i).fill('1');
      await m.button('Add effect').click();
      assert.equal(await box.getByLabel('Taxonomy item').locator('option').count(), 146);
      await box.getByLabel('Taxonomy item').selectOption('1.1.1.a');
      await box.getByLabel('Signed effect').selectOption('40');
      await box.getByPlaceholder('How the observed action supports this item and score')
        .fill('Fictional evidence supports the recorded effect.');
    }
    await m.button('Approve assessment').click();
    await m.frame.getByText('Assessment approved for future publics.', {exact: true}).waitFor();
    await shot(m.page, 'integrated-reviewed');
    assert.deepEqual((await round.get()).get('result'), frozen);
    assert.equal((await db.collection('sandboxContributionReviews').get()).size, 1);

    if (demo) {
      const after = await demo.check(a, shot, true);
      await demo.publish(db, a, control, after, frozenSource);
    }
    for (const visitor of [a, b, m]) {
      if (demo) {
        await visitor.page.reload();
        await visitor.frame.locator('.summary-link').first().waitFor();
      } else {
        await visitor.close();
      }
      await visitor.menu('Release profile');
      await visitor.page.locator('#profiles').waitFor();
      assert.equal(await visitor.page.locator('#reader').count(), 0);
    }
    assert.deepEqual(denied, []);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({browserJourney: 'passed', unauthorizedRequests: denied.length,
      doubleSendAttempts: 2, durablePosts: 1, frozenResultPreserved: true, measurements}));
  } finally {
    await browser.close();
    site.close();
  }
}

run().catch(error => {
  console.error(error.stack);
  process.exitCode = 1;
}).finally(() => deleteApp(app));