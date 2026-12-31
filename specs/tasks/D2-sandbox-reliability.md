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

## Result on 2026-12-31

**The offline hour passed. External testing remains on hold.** Six
simulated participants in six isolated Chrome tabs followed the same
discussion across two packaged Node workers. The uninterrupted interval
started at 08:21:19 UTC and ran for 3,626.695 seconds. The longest
10-second heartbeat interval was 10.016 seconds. Login changes and
worker restarts are included. Seeding and final refusal probes are
outside the timer. Totals include worker startup and shutdown.

| Check | [3Q](D2-sandbox-hour.md) | 3R |
| --- | ---: | ---: |
| First complete directory per worker | 9,164 reads | 106 reads |
| Ledger reads | 37,438 | 20,829 |
| Independently observed worker reads | 37,271 | 20,829 |
| Writes | 1,896 | 2,062 |
| Deletes | 12 | 12 |
| Settled read difference | 167 | 0 |
| Transaction lock timeouts | 12 | 0 |
| Additional cold directory | Refused | All 9,150 returned |
| Draft after refused post and refresh | Lost | Retained |
| Manual retry | Unavailable | One new message |

Ledger reads fell by 16,609 (44.4%). The first directory itself saved
9,058 reads per cold worker (98.8%). The two journeys differ. 3Q used
two groups of three for 62 minutes following a failed shared discussion
burst. 3R included all six on one topic, verified the immediate replay
and exercised an additional cold directory and successful manual retry.
More readers refreshed each change. Writes rose by 166. These totals are
emulator observations for the guided Bilim workload. They exclude large
Andim publication and Join, actual identity traffic and hosted billing.

Remaining ordinary capacity was **18,971 reads, 13,738 writes and 15,788
deletes**. A second identical full run would exceed the ordinary read
limit by 1,858 on the same Pacific day. Keep windows on separate days.
The two workers used about 128 combined CPU seconds and peaked at 483 MiB
combined resident memory at sampling points. This excludes the browser,
emulator, operating system and driver.

| Settled checkpoint | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| First logins including compatibility boot | 28 | 21 | 0 |
| Cold refusal and denied view | 35 | 24 | 0 |
| Two cold directories | 247 | 32 | 0 |
| First expiry | 6,504 | 768 | 0 |
| Staggered second expiry | 12,128 | 1,284 | 0 |
| Rollback, saved edit and frozen result | 12,536 | 1,329 | 0 |
| Third expiry | 16,080 | 1,617 | 0 |
| Fourth expiry | 19,745 | 1,943 | 0 |
| Reopened, retried once and closed | 20,715 | 2,032 | 0 |
| Release and sign-out | 20,829 | 2,062 | 12 |

Both counters matched at every checkpoint above. The emulator reported
140 rejected stale write preconditions. These were resolved without a
lock timeout. No unexpected HTTP refusal, external request, service
worker or page error was recorded. The visitor-facing closures were
deliberate isolated fixture changes. No quota amounts were reset.

### Participant and rollback evidence

- All six saw one copy of the same post after immediate cross-worker
  replay, including the reader with an interrupted notification and unsent
  text. The original operation had one receipt. Reply and reaction passed.
  There were 234 successful browser watch responses and 24 lease renewals.
- Three synchronized expiry groups and one staggered group refused 24
  expired renewals and 24 old views. Fresh logins preserved all six
  original leases and deadlines. Sign-out on one worker blocked reuse on
  the other. The harness uses in-memory synthetic identities and starts
  a new pair of workers to inject each set of logins.
- Round #53 counted both votes. Task completion, independent review and
  a 243-member Bilim publication passed. Switching to the second compatible
  installation preserved the later edit, exact frozen result, daily ledger
  and original issue and discussion versions. Replaying the edit produced
  no second receipt. Both installations use the same application manifest.
  Compatibility with older schemas or an unpatched worker is untested.
- With admission closed, the post returned 429. The operator guidance and
  draft stayed visible. A manual refresh returned two more 429 responses
  without removing the frame. Reopening alone sent nothing. One manual
  retry used the same operation ID, created exactly one message and
  cleared the draft. All six released their profiles and signed out under
  closed admission.

## What changed

### Draft and identity boundary

[The session bridge](../../scripts/stage2/session.js) distinguishes
temporary failures from access failures. A refused post or refresh keeps
the current composer. [Discussion](../../scripts/stage2/discussion.js)
gives a quota instruction or, for an uncertain delivery, asks the visitor
to check Refresh messages before resending. The same unchanged attempt
keeps its operation ID. Nothing resubmits on a timer or on reopening.
A failed post no longer automatically starts two failing detail queries.
A refused manual refresh also leaves the draft available. A successful
refresh resumes watching.

Text remains in the current frame only. There is no new browser storage,
export or server-side draft. Ending the login, replacing the lease,
leaving the page or losing authorization still discards the view.
A refused renewal now checks the existing session once on the reserved
read path. That check cannot extend the lease. A missing, replaced or
expired lease clears the view. The existing retry limit for interrupted
reads is unchanged.

### Contention and accounting

[The shared runtime](../../scripts/stage3/cohort-runtime.js) serializes
local ledger edits and conditionally writes the single daily document
against its Firestore update time. Both workers can read the same state.
Only one writer can replace that version. Rejected version preconditions
reread the document and recompute the decision with bounded jitter and
at most 12 attempts. Every previous snapshot and Join estimate read is
included on the winning write. The Join transaction still rechecks the
round version before mutation. Business operations, policy and session
checks retain their transaction boundaries. A version conflict never
resubmits a participant mutation. Uncertain requests keep their reserved
allowance. Missing or malformed ledgers fail closed.

[Worker startup](../../scripts/stage3/candidate.js) charges the preflight,
including the bookkeeping operation. A rejected cold load accounts for
policy, session and view lookup for each waiting request. Refused view
creation charges its reads and ledger write. The [notification check](../../scripts/stage3/coordination.js)
counts a policy lookup only when the account adapter actually reads it.
The [observer](../../scripts/stage3/worker-observer.js) measures reads from
both workers and counts successful conditional updates. In-flight watches
hold reservations. Compare counters after settlement, with no open watches.
Fixture writes and the independent driver's assertions remain outside
both counters.

The ordinary 39,800 / 15,800 / 15,800 application limits and the
200-per-category recovery allowance are unchanged. Successful comparison
in an emulator cannot guarantee a billing cap, reconcile work on an
unreachable ledger, or determine the outcome of an ambiguous RPC.
Stop and reconcile before reopening after such a failure. A failed
conditional update is distinct from a lock timeout.

### Compact roster

[Seed preparation](../../scripts/stage3/seed_population.py) optionally
builds the roster directly from the already pinned, sanitized cohort.
It uses the same eligible profile fields and document-ID order as the
full projection. No additional scan of the database is needed. The
additional 92 documents are 91 groups of 100 and one group of 50 under
`sandboxRoster`. Their gzip payloads total 2,467,228 bytes after base64
encoding, excluding database overhead. Plan 92 extra creates and 92
read-backs once per seed. The disposable database has 15,895 records
before trial setup. The 9,150 historical user vector documents are not
needed by the offline scorer. The original archive stays unchanged.

[Projection loading](../../scripts/stage3/projection.js) uses a bounded
query with one extra slot to detect unexpected chunks. It requires the
exact chunk IDs, sizes, bounded inflation, 9,150 rows and the existing
generation digest. Wrong or stale projections cannot silently switch
to a full scan. The per-worker cache retains the existing day and
generation checks. No roster, claims or credentials are packaged with
the code. Any future target would need separate approval, server-only
access and verified generation publication before serving visitors.

## Reproduction

Use the [offline package procedure](D2-sandbox-package.md#reproduction)
twice in new directories on A at the same revision. The two installations
must have identical application manifests. Keep the existing preview
and fallback separate. Follow the [hour setup](D2-sandbox-hour.md#reproduction)
for NODE_PATH, STAGE_CHROME and the disposable loopback emulator with
deny rules. Use the new roster flag for this revision. Start with a
fresh emulator for every run. Allow 75 minutes awake before the next
Pacific day for the timed run.

    $env:GCLOUD_PROJECT = 'demo-isr-sandbox'
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:18169'
    $archive = 'A:\ISR\mvp\dbbackup\d1-20261114-123138'
    python -B scripts/stage3/seed_population.py --cohort --roster --backup $archive
    if ($LASTEXITCODE) { throw 'Seed failed' }
    node scripts/stage3/hour.js $candidate $previous
    if ($LASTEXITCODE) { throw 'Acceptance failed' }

Append `--refusal-only` for the short test. Use a separate empty
disposable emulator for `node scripts/stage3/workers.js`. Shut each
down without exporting. No activation or scheduler changes are part of
this procedure.

## Status log

2026-12-31. PR199 merged at 6d9e1d8. Verified the compact roster against
the original generation digest and ran the short six-reader regression.
The separate worker exercise passed competing admission, interruption
before and after commit, replay, revocation, restart, midnight and exit.
The first timed attempt stopped over six excess policy reads at expiry.
The corrected full run above passed. The final Windows suites passed
541 Node and 443 Python tests with seven and four skips. Disposable
processes stopped without export. The original preview and fallback stayed
up. Values automation stayed disabled. No provider calls, infrastructure
activation or changes to normal mode.
