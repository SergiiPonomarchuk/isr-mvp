'use strict';
// Test-only attribution. Never use visitor input as a report key.
const assert = require('node:assert/strict');
const {ceiling, allowed} = require('./cohort-runtime');
const commands = new Set(['session','profiles','adopt','dashboard','watch','detail','renew','release','exit']);

function category(req, cleanup) {
  if (cleanup) return 'cleanup';
  if (req.path === '/session/challenge' || req.path === '/session/login') return 'sign-in';
  if (req.path === '/session/context') return 'context';
  if (req.path !== '/reader') return 'page';
  try {
    const command = JSON.parse(req.raw)?.command;
    return commands.has(command) ? command : 'other-reader';
  } catch { return 'malformed'; }
}

// Merge each worker exactly once after its outstanding requests have drained.
function collect(report, buckets) {
  for (const [key, counts] of Object.entries(buckets)) {
    const row = report[key] ??= [0,0,0,0];
    counts.forEach((n,i) => {row[i] += n;});
  }
}

function headroom(report, observed) {
  const summed = observed.map((_,i) => Object.values(report).reduce((s,row) => s + row[i+1], 0));
  assert.deepEqual(summed, observed, 'Unattributed worker operations');
  const remaining = ceiling.map((n,i) => n - observed[i]);
  const ordinary = remaining.map(n => n - 200);
  assert(allowed(observed, ordinary));
  assert(allowed(observed, remaining, true));
  assert(ordinary.every((_,i) => !allowed(observed, ordinary.map((v,j) => v + Number(i===j)))));
  return {ceiling, remaining, ordinary};
}

module.exports = {category, collect, headroom};
