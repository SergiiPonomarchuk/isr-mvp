# Bilim Stage 3F | Concurrent workers and profile geography

The [Stage 3G follow-up](D2-sandbox-shared.md) covers shared sessions, topic refresh and the local preview update.

## Scope approved after PR186

Follow the [Stage 3D plan](D2-sandbox-decision.md#offline-work-recommended-next).
Use distinct Node processes and a disposable demo emulator only. Race the
last reservation, interrupt a write at different stages, retry from another
process, check revocation, recovery, Pacific-day boundaries and ledger failure.
Keep all infrastructure, normal mode, the existing preview and scheduled
Values work untouched.

Trace HOME and PROPERTY from the roster to the import and the Profile modal.
Correct display in the sandbox only. Keep location coordinates server-side,
retain separate anchor types and preserve existing edits and matching.

## Profile geography

The [roster](../../db/profiles.json) supplies the 9,150 identities. The
[history import](../../scripts/prepare_d2_sandbox_history.py) takes the
profile fields from the later archive. The original and archived addresses
are different by design.

| Offline comparison | Result |
| --- | --- |
| HOME | All 9,150 archived profiles have one HOME with an address. None has a HOME place field. |
| Text | 9,027 HOME addresses are unchanged. All 123 original Andim residents have a specific street in one of 45 family homes. |
| Position | 8,925 HOME coordinate pairs differ from the original roster. Keep the later spatial data. |
| PROPERTY | 4,714 people have a total of 5,792 property rows. A property may be rented out, a garden or a business. |
| WORK | 4,911 work anchors. Identical place and address appear just once. |

The [P2 migration](../../scripts/migrate_p2.py) assigns fictional streets
to Andim households and distributes buildings spatially. The earlier
[profile projection](../../scripts/stage2/read.js) retained only type and
place. This left HOME empty and often kept a PROPERTY label. The original
renderer then printed empty parentheses and a coordinate placeholder.

The sandbox now formats each imported anchor independently and passes only
type and display text through the existing profile schema. HOME uses the
address, a building fallback and the unit where applicable. City houses
carry the Andim label. PROPERTY shows the property's own address and use.
No home is inferred from ownership. The [frame adapter](../../scripts/stage2/server.js)
omits the coordinate placeholder. The directory and MR1 still use the stored
positions. No seed changes, geocoding, database patch or embedding refresh.

The full archive check compared labels with 9,150 addresses, verified every
Andim label and checked the type, address availability and lack of coordinates
for each projected row. Two representative browser checks on a separate copy
showed the following results.

| UID | Profile modal |
| --- | --- |
| 1 | HOME — Andim, Quill Lane 1 |
| 2 | HOME — osbb 2, h12, flat 28. PROPERTY — osbb 2, h12, flat 28, home. |

Saved location edits remain authoritative over imported labels. A saved blank
can still show “Address not recorded”. Use the existing restore action only if
the visitor intends to discard edits to that section. Neither the persistent
preview nor its fallback was switched.

## Independent worker rehearsal

[Two child processes](../../scripts/stage3/workers.js) use separate Node HTTP
servers and Firestore clients against a single disposable emulator. They share
a synthetic account, a profile lease, an access document and a budget key.
Only the parent can pause its test workers via IPC. No fault triggers are
exposed over HTTP. The one-process queue cannot serialize these workers.

| Scenario | Required outcome and observed behavior |
| --- | --- |
| One remaining reservation | Starting at 39,548 reads, two identical saves raced for the last 252 ordinary reads. One won and one received 429. Killing the winner retained its reservation without creating an edit. The recovery session still worked. |
| Crash during the transaction | A worker was killed after queuing both writes but before commit. No edit or receipt survived. The entire 252-read, 32-write, four-delete allowance stayed charged. The survivor retried the identical operation after lock expiry, creating one edit and one receipt. |
| Crash after commit | The worker was killed before settlement and response. Both replacement processes replayed the same request. One receipt remained, the edit timestamp stayed unchanged and the revision was two. |
| Access removed | Revoking reviewer permission after admission and before the transaction caused 403 with no review or receipt. Revoking after evidence retrieval withheld the private payload. The old view failed. A new grant and identification allowed one review. |
| Confirmation and watch | Another process refused an unissued confirmation with 409 and a watch without its own grant with 403. The issuing process confirmed once. Disabling the account during watch authorization withheld the response. |
| Pacific midnight | A staged write spanning the simulated boundary rolled back without a receipt. A missing new-day ledger returned 429. Provisioning it explicitly allowed the retry. The old ledger did not change during the new-day operation. |
| Closed or exhausted | The closed gate refused edits and allowed recovery. Exhaustion refused the session. Sign-out on the issuing server still succeeded. |

### Safety limits

The [offline runtime](../../scripts/stage3/cohort-runtime.js) now requires
a valid, explicitly provisioned ledger. The trial uses 40,000 reads, 16,000
writes and 16,000 deletes per Pacific day, including a recovery reserve of
200 in each category. A fresh synthetic budget separates the saturation
case from the crash cases. Interrupted requests can leave locks in the
emulator. A temporary transaction failure returns 503 instead of 403. The
test driver makes bounded attempts with the same operation ID and a fresh
reservation. A lost worker or uncertain business RPC retains its allowance.
There is no automatic production retry or reservation refund.

The worker option checks the trusted policy generation, invitation,
enabled status and required role in the business transaction and again
before returning data. A policy change must advance its generation. A
revocation committed before the protected operation blocks it. It cannot
undo an operation that already committed. The [account adapter](../../scripts/stage2/account.js)
binds the generation to the server view. The local role-switch preview
does not use the worker authority.

These are functional tests. Identity lookups, assertion reads, aborts,
index charges and background activity are not a complete billing model.
The application checks the clock before returning from the transaction
callback. This cannot guarantee which side of midnight a remote server
will commit on. There is no external authentication or cross-server
session store. Views, notifications, confirmation prompts and logout are
process-local. Re-identify, refresh and request a new confirmation after
changing servers. Keep external access on hold. Next rehearse session
invalidation and notification delivery across workers, then bound reads,
retries and reservations before considering an external trial.

### Reproduction

Use a fresh empty single-project emulator with the sandbox deny rules.
Leave ports 15169 and 15170 free. Supply the functions dependencies on
NODE_PATH. The worker script exits if it sees any existing collections.
It terminates only its own children. The simulated clock places the
synthetic lease across a January Pacific midnight.

    $env:GCLOUD_PROJECT = 'demo-isr-sandbox'
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:18169'
    node scripts/stage3/workers.js

Stop that emulator. Use a different clean instance for the
[six-account run](D2-sandbox-cohort.md#reproduction). That exercise
uses the full population and original interface and checks visible
profile labels against the dashboard. Its two listeners share a process.
The two-worker test above uses a small independent fixture.

## Status log

2026-12-29. PR186 merged at `588a4fd`. Offline exercises passed.
All 15,803 selected cohort documents were read back. The original UI
passed with zero external browser requests and retained the later edit.
The cohort recorded 35,438 reads, 6,167 writes and 36 deletes. Node passed
505 tests with seven skipped. Python ran 447 with four skipped. The
13 focused tests passed. No provider calls, normal database access, cloud
activation or Values scheduler changes.
