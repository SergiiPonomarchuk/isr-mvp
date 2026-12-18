'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {newRound, view, summarize, transition} = require('../sandbox/rounds');
const now = Date.UTC(2026,11,18,12);
const make = () => newRound('1', {'1': 30, '2': 30, '3': 29.9, '4': 10.1}, 'Example', ['A','B'], now);

test('fresh rounds have empty ballots and require both thresholds', () => {
  const round = make();
  assert.equal(view(round, '1').counted, 0);
  assert.equal(round.ends, null);
  round.support['1'] = 'finish_voting';
  round.ballots['3'] = 1;
  assert.equal(summarize(round).management.action, null);
  round.ballots = {'2': 1};
  round.support = {'3': 'finish_voting'};
  assert.equal(summarize(round).management.action, null);
  round.support = {'1': 'finish_voting'};
  assert.equal(summarize(round).management.action, 'finish_voting');
  transition(round, 'finish_voting', now);
  assert.equal(round.result.winner, 1);
  assert.equal(round.result.share, 0.3);
});

test('tie blocks finishing and no synthetic choices or fallback weights are supplied', () => {
  const r = make();
  r.ballots = {'1': 0, '2': 1};
  assert.match(view(r,'1').blocked, /tied/);
  assert.throws(() => transition(r,'finish_voting',now));
  const follow = newRound('1', r.weights, 'Follow-up', [], now, {location:'Bilim'});
  assert.equal(follow.ends, '2027-01-18');
  assert.match(view(follow,'1').blocked, /option/);
  for (const weights of [{}, {'1':0}, {'1':-1}, {'1':'1'}, {'1':NaN}]) {
    assert.throws(() => newRound('1', weights, 'Invalid', [], now));
  }
});
