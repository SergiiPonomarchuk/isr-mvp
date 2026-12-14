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
