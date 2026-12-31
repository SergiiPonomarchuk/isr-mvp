# Stage 3R | Offline participant reliability

## Approved plan

Follow [3Q](D2-sandbox-hour.md). Keep unsent text and the operation ID
in the authorized view on refusal, give actionable guidance and verify a
manual retry. Clear the view at expiry or revocation. Serialize contending
budget updates with checked versions. Charge observed reads including
startup, conflicts and cold refusals. Keep uncertain work charged. Reduce
cold roster reads using an immutable, verified projection of the same
9,150 users. Keep the original scoring, limits and reserve.

Test isolated workers, six simultaneous readers, expiry, a rejected cold
load, the interrupted notification and rollback. Repeat the real hour
after focused checks and reconcile both worker counters with the ledger.
Only the disposable demo emulator and synthetic credentials are in scope.
No infrastructure, providers, persistent preview, normal mode or Values
automation.
