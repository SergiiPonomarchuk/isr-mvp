'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const mode = require('../../prototype/sandbox/sandbox-mode');
const {messageData, messagePreview} = require('../../prototype/js/discussion-message');

test('sandbox configuration fails closed on another origin or Firebase app', () => {
  assert.equal(mode.configFor(mode.origin, []).projectId, 'demo-isr-sandbox');
  assert.throws(() => mode.configFor('http://127.0.0.1:5000', []));
  assert.throws(() => mode.configFor(mode.origin, [{options: {projectId: 'demo-isr-normal'}}]));
});

test('fictional lookup and fixture image coordinates keep Andim outside Bilim', () => {
  const bounds = {north: 16, south: 8, west: 2, east: 8};
  assert.equal(mode.image, '/image/bilim.jpg');
  assert.deepEqual(mode.lookup('  an'), [{name: 'Andim', onMap: false}]);
  assert.deepEqual(mode.lookup('basel'), []);
  assert.deepEqual(mode.pin({name: 'Bilim', lat: 12, lng: 5}, bounds), {x: 0.5, y: 0.5});
  assert.equal(mode.pin({name: 'Andim', lat: 12, lng: 5}, bounds), null);
  assert.equal(mode.pin({name: 'Bilim', lat: 12, lng: 5}, null), null);
});

test('shared message and preview preserve the legacy format and optional parent', () => {
  const posted = messageData('7', 'A message', '2026-12-14T00:00:00.000Z', null);
  assert.deepEqual(posted, {uid: '7', text: 'A message', timestamp: '2026-12-14T00:00:00.000Z', marks: []});
  assert.equal(messageData('7', 'A reply', posted.timestamp, 11).parentID, 11);
  assert.deepEqual(messagePreview(posted, 'Synthetic Profile'), {
    last_message_sender_name: 'Synthetic Profile', last_message_sender_uid: '7',
    last_message_text: posted.text, last_message_timestamp: posted.timestamp
  });
});

test('sandbox manual deadlines apply only to chat and preserve the source dates', () => {
  const {activeChat} = require('../sandbox/participation');
  const now = Date.UTC(2027, 0, 15);
  for (const ends of ['2026-12-09', '2026-12-13']) {
    const disc = Object.freeze({ends});
    assert.equal(activeChat(disc, undefined, false, now), true);
    assert.equal(activeChat(disc, {status: 'open', ends}, true, now), false);
    for (const status of ['in_process', 'tasks', 'inactive', 'archived', 'approved']) {
      assert.equal(activeChat(disc, {status}, false, now), false);
    }
    assert.equal(activeChat({...disc, status: 'Voting'}, undefined, false, now), false);
  }
  assert.equal(activeChat({ends: '2026-12-08'}, undefined, false, now), false);
  assert.equal(activeChat({ends: '2027-01-15'}, undefined, false, now), true);
});

test('task progress, transfer, completion and reopening retain the selected results', () => {
  const {taskChanges} = require('../sandbox/todo');
  let task = {revision: 0, in_charge_uid: '1', progress: 0, status: 'pending'};
  const update = (command, fields = {}) => {
    task = {...task, ...taskChanges(Object.freeze(task), {command, ...fields}, '2026-12-18T12:00:00Z')};
  };
  update('progressTask', {progress: 35, results: 'Survey started'});
  assert.equal(task.status, 'in_process');
  update('assignTask', {assignee: '2'});
  assert.equal(task.in_charge_uid, '2');
  assert.equal(task.progress, 35);
  update('completeTask', {results: 'Survey filed'});
  assert.equal(task.status, 'done');
  assert.equal(task.progress, 100);
  assert.ok(task.completedAt);
  update('reopenTask');
  assert.equal(task.status, 'pending');
  assert.equal(task.completedAt, null);
  assert.equal(task.results, 'Survey filed');
  assert.equal(task.revision, 4);
});

test('Bilim map uses the calibrated rotation and metre scale', () => {
  const {haversineDistance} = require('../geo');
  const {width, height, pixelsPerKm} = mode.map;
  assert.deepEqual(mode.mapLocation(3314.69 / width, 1213.36 / height), [47.595, 7.62]);
  const center = mode.mapLocation(0.5, 0.5);
  assert.ok(Math.abs(center[0] - 47.593128) < 0.00001 && Math.abs(center[1] - 7.615803) < 0.00001);
  for (const [x, y] of [[0.5 + pixelsPerKm / width, 0.5], [0.5, 0.5 + pixelsPerKm / height]]) {
    assert.ok(Math.abs(haversineDistance(center, mode.mapLocation(x, y)) - 1000) < 1);
  }
  assert.equal(mode.mapLocation(-0.01, 0.5), null);
  assert.equal(mode.mapLocation(NaN, 0.5), null);
});

test('adoption filters combine exact age, profession and gender with home only', () => {
  const {filters, attributes} = require('../sandbox/profile-filter');
  const center = mode.mapLocation(.5, .5);
  const data = {gender: 'Female', ageMin: 30, ageMax: 30, profession: 'EngIN',
    geo: {x: .5, y: .5, radiusKm: 1}};
  const source = {birthDate: '1996-12-18', gender: 'Female', post: [{job:'Writer'}, {job:'Engineer'}],
    geography: [{type: 'work', geo: center}, {type: 'home', geo: center}]};
  const match = filters(data, assert.ok);
  const row = attributes(source, '2026-12-18');
  assert.ok(match(row));
  assert.ok(!match(attributes(source, '2026-12-17')));
  assert.ok(!match({...row, gender: 'Male'}));
  assert.ok(!match({...row, jobs: ['writer']}));
  assert.ok(!match(attributes({...source, geography: source.geography.slice(0,1)}, '2026-12-18')));
  assert.ok(!match({...row, home: mode.mapLocation(0, 0)}));
  for (const radiusKm of [0.1, 5]) assert.ok(filters({geo: {...data.geo, radiusKm}}, assert.ok)(row));
  for (const radiusKm of [0, 0.15, 5.1, '1', NaN]) {
    assert.throws(() => filters({geo: {...data.geo, radiusKm}}, assert.ok));
  }
  assert.throws(() => filters({ageMin: 40, ageMax: 30}, assert.ok));
  assert.equal(filters({}, assert.ok), null);
});
