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
