'use strict';
// Shared review-only admission, outside the handler reservation. A worker
// crash leaves the slot closed for the request deadline and its grace time.
const {randomUUID, createHash} = require('node:crypto');
const {revise, allowed, ceiling} = require('./cohort-runtime');

function slots(row, now) {
  const all = row.slots ?? [];
  if (!Array.isArray(all) || all.length > 16 || all.some(s =>
    typeof s?.id !== 'string' || !Number.isSafeInteger(s.until) ||
    typeof s.recovery !== 'boolean' || !(s.watch === null || /^[a-f0-9]{64}$/.test(s.watch))))
    throw Error('Invalid admission state');
  return all.filter(s => s.until > now);
}
function available(active, recovery, watch) {
  if (active.length >= 16 || (!recovery && active.filter(s => !s.recovery).length >= 14)) return false;
  const watching = active.filter(s => s.watch !== null);
  return !watch || (watching.length < 6 && !watching.some(s => s.watch === watch));
}
async function admit(ledger, clock, subject, command, work) {
  const ref = ledger();
  const recovery = ['session', 'release', 'exit'].includes(command);
  const watch = command === 'watch' ? createHash('sha256').update(subject).digest('hex') : null;
  const id = randomUUID();
  const accepted = await revise(ref, row => {
    const now = clock(), active = slots(row, now);
    const ok = (!row.closed || recovery) && allowed(row.used, [2, 2, 0], recovery) &&
      available(active, recovery, watch);
    // Reserve the settlement too. Failed admissions pay only the first edit.
    const n = ok ? 2 : 1;
    const used = row.used.map((x, i) => i === 2 ? x : x + n);
    if (ok) active.push({id, recovery, watch, until: now + 125000});
    return {result: ok, patch: {used, slots: active, closed: row.closed || used.some((x,i) => x > ceiling[i])}};
  });
  if (!accepted) return {status: 429};
  try {
    return await work();
  } finally {
    await revise(ref, row => {
      const active = slots(row, clock());
      if (!active.some(s => s.id === id)) throw Error('Admission expired');
      // revise adds the cost of stale conditional reads to row.used.
      return {patch: {used: row.used, slots: active.filter(s => s.id !== id)}};
    });
  }
}

module.exports = {admit, available, slots};
