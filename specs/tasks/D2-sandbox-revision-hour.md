# Stage 3AG | Two revisions and a closed sandbox recovery rehearsal

## Approved scope and plan

On January 1, 2027 the owner requested the offline gate in the
[Option A plan](D2-sandbox-option-a-plan.md) after PR214.
Use a disposable loopback emulator, fake paired identities and a private
test transport. No real auth, infrastructure, production reads or writes,
provider calls, normal mode, changes to the preview or Values automation.

1. Check the complete pinned generation, including historical vectors, 92
   roster chunks and 76 independent round overlays. Close on any mismatch.
2. Build two compatible local application revisions. Exercise the original
   interface with six simulated participants, shared authentication,
   concurrent workers, expiry, rollback and request replay.
3. Require 3,600 real seconds with a heartbeat guard. Exercise admission,
   notifications, adoption, discussion, voting, task review, MR1 and a
   later edit. Reconcile observed worker reads, writes and deletes with
   the shared daily ledger including refusal and cleanup.
4. Recover a closed copy from backup and a later journal. Check the
   population, edits, original history, withdrawal and frozen results.
   Document any gap, update the handoff and review the remaining controls
   before seeking any separate approval.

## Status log

2027-01-01. PR214 merged at d348129. Offline work authorized.

The first attempt encountered a 503 during simultaneous discussion
refreshes after a reply and reaction. The emulator recorded repeated
stale update preconditions. Revise only the ledger's conditional
edit on a definite precondition failure. Use up to 40 attempts and
a randomized delay capped at 510 ms per retry. Keep uncertain work
charged. A 13-conflict fixture and four previous reliability tests passed.
Rebuild both candidate and fallback before repeating the full gate.
