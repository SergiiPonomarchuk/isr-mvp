# Stage 3AJ | Dashboard and notification reads

## Approved plan

The owner approved the offline follow-up to the
[3AI hour](D2-sandbox-optimized-hour.md) on January 2, 2027.
Work from PR217 at 089b193. Keep the merge decision separate.

1. Combine sparse dashboard lookups within the current transaction.
   Retain the exact topic order, projections and missing-row behavior.
   Never reuse mutable records across requests or visitors.
2. Inspect the repeated session lookup when a paired watch completes.
   Retain the topic grant, listener checks, cancellation, deadlines,
   profile eligibility and final policy, session, role, generation and
   lease checks. Keep other entry paths and the daily limits unchanged.
3. Compare the two installed revisions on the same verified disposable
   generation. Check unchanged dashboard refreshes, an actual change,
   an idle 90-second wait, prompt notification, reconnect and revocation.
   Require matching authorized replies, no stale disclosure and exact
   SDK and ledger reconciliation. Check six simulated visitors, the
   original interface, draft recovery and manual retry. Report the sample
   separately from the 3AI hour.
4. Run offline regressions and record the evidence, handoff and change
   log in the review branch. No infrastructure, providers, normal mode,
   Values automation or changes to the installed previews.

## What changed

The [dashboard](../../scripts/stage2/read.js) used two point reads
per member topic for optional issue and thread records. Missing documents
were still counted. Query each collection for at most 30 authorized
document IDs at a time in the same transaction. Match projections by ID,
retain the original discussion order and distinguish a missing record
from an existing record with no projected fields. The meter still
charges at least one read per query, even for an empty page. Keep
fresh membership, last-message, moderation, vote, action and profile
reads. There is no visitor cache or change to the interface.

The [watch](../../scripts/stage3/coordination.js) previously reloaded
the session and adoption at completion, immediately followed by
[final disclosure](../../scripts/stage3/shared-entry.js). Only the
paired review path can defer that first check. It now reads eligibility
in the same final transaction as the budget, population marker, policy,
session and both sides of the lease. Require a nonempty lease ID,
matching owner and expiry, and a still-eligible profile. Budget seven
reads per attempt for up to four attempts. Keep the original watch
grant, proof verification, live cancellation listeners, 90-second
timeout and Pacific-day boundary. Other callers retain their previous
session lookup. No quotas, cost limits or uncertain-commit rules changed.

## Reproduction

Use [3AI prerequisites](D2-sandbox-optimized-hour.md#measurement-and-reproduction)
on Windows with the same line endings, original closed 493-page archive
and pinned PR216 package (`$old`). The PR217 worker is that same package.
Use the deny-all emulator only at `127.0.0.1:18169` on
`demo-isr-sandbox`. Keep all installed previews separate. Stop on
any failed check. Use a fresh output directory `$new` on drive A.

1. Build `node scripts/stage3/build.js $new trial 15169` from this
   branch. Install production dependencies there with the primed npm
   cache and the [3AG offline flags](D2-sandbox-revision-hour.md#reproduction).
   From this checkout run
   `node scripts/stage3/review-build.js $old $new --refresh`.
   To reconstruct an older pair use its original checkout. The
   [verifier](../../scripts/stage3/review-build.js) checks the dependency
   lock, assets, server modules and entry overlay. Only the dashboard
   reader, cohort runtime, coordination and shared entry may differ.
2. On an empty disposable emulator restore with
   `node scripts/stage3/review-backup.js $baseline $pin`. Verify all
   25,121 records, including 9,150 users. Run
   `node scripts/stage3/hour.js $new $old --review --refusal-only --compare --refresh`.
   This runs the [matched comparison](../../scripts/stage3/compare-reads.js),
   [refresh tests](../../scripts/stage3/refresh-reads.js) and a short
   interactive stress run. Discard the emulator without export.
3. Use separate empty emulators for
   `node scripts/stage3/disclosure-check.js $old --optimized` and
   `node scripts/stage3/disclosure-check.js $new --refresh`. Require
   unchanged controls and denied changed replies. Stop without export.

| Installed review | SHA-256 |
| --- | --- |
| PR217 | `820d64e49d72880fed925bf1e2dcb27e37f44a7395e224fdd1843e52c61f5e44` |
| 3AJ | `b78c13fcda7f720fb2b2e5371a860b9d58fe14265f7c5df3ad898c2916aaa477` |

## Measured comparison

One worker ran each revision on the same restored population and
daily ledger. The test alternated request order by visitor for dashboard
comparisons. All six dashboards matched across revisions, matched
their unchanged refreshes, and showed the last real post. Each worker
then had the same view of both topics. The two live notifications used
successive posts with the other worker as sender. The test counted only the
receiving worker for those waits. Independent counters include
conditional update contention. Timing below is one observation per
revision, including the send where applicable.

| Work measured | PR217 reads | 3AJ reads | Saved |
| --- | ---: | ---: | ---: |
| Six initial dashboards with one follow-up | 1,491 | 1,218 | 273 |
| Six immediate catch-ups | 162 | 126 | 36 |
| Other 30 matched controls | 672 | 672 | 0 |
| Six dashboards after opening a second topic | 1,503 | 1,230 | 273 |
| Six unchanged refreshes | 1,503 | 1,230 | 273 |
| Six refreshes after actual messages | 1,503 | 1,230 | 273 |
| Quiet watch | 30 | 24 | 6 |
| Watch receiving a new post | 32 | 25 | 7 |
| Reconnect to another worker with an older version | 27 | 21 | 6 |
| **Total for 63 paired measurements** | **6,923** | **5,776** | **1,147** |

The sample used 16.6% fewer reads. Both revisions used 486 writes
and zero deletes for these requests. The quiet waits lasted 90.878
and 90.839 seconds. The live changes reached the test
controller in 1.509 and 1.461 seconds. Catch-up took 0.984 and
0.776 seconds. These are local observations, with no hosted latency
or billing guarantee.

The complete short run, including both arms, setup commands, posts
and the separate six-visitor interface exercise, settled at 23,801
reads, 3,487 writes and 18 deletes. The independent SDK counters and
daily ledger agreed. There were 208 stale conditional updates and
no browser faults. The test recovered a lost notification, preserved
the draft and replayed a post across processes. Both voters, task
completion, Contribution review and the 243-member Bilim publication
passed. Six watches resumed after a reply and reaction. Deliberate
admission closure refused a post and two details. Manual retry saved
once. All visitors released and signed out.

This is a short comparison with two revisions. Use the
[3AI hour](D2-sandbox-optimized-hour.md#results-on-january-2)
for capacity planning until a full rerun with both workers updated.
Keep one supervised hour per Pacific day, reserve 200 of each
operation type and budget operator work separately.

## Access changes during a request

Both installed packages withheld all eight session replies after
access or lease changes. Withdrawal released the lease, blocked the
old session on both clients and preserved a reassignment on replay.

The [watch test](../../scripts/stage3/watch-disclosure.js) checked a
valid catch-up on each fixture, then injected a committed change through
a second client just before the worker consumed the next topic snapshot.
Each pending reply was refused with no value or new session cookie.
The five denied requests are separate from the matched table above.

| Change | PR217 reads | 3AJ reads |
| --- | ---: | ---: |
| Logout | 13 | 18 |
| Role change | 14 | 18 |
| Profile eligibility removed | 19 | 21 |
| Reverse lease replaced | 18 | 20 |
| Withdrawal | 14 | 17 |
| **Denied requests** | **78** | **94** |

Each late denial used eight writes versus six before. The final
transaction has its own reservation and settlement. Keeping those
checks last costs 16 more reads and ten more accounting writes over
these five denials. Including the five successful controls, the SDK
and daily ledger agreed on 213 reads and 70 writes for PR217 and
199 reads and 80 writes for 3AJ, with zero deletes in either worker
sample. Operator changes use a separate client. No extra charge was
observed on the successful comparisons. Retain the full final gate.
Review denial rates and available headroom under contention before
changing the supervised window.

## Status log

2027-01-02. Authorized the offline comparison. PR217 is open.

2027-01-02. Completed the 63-pair exercise and both disclosure fixtures.
The 25,121 baseline records verified. The short live-message and
reconnection checks passed. Windows passed 608 Node tests with seven
skips and 443 Python tests with four skips. All disposable emulators
stopped without export. No provider use, external activation, access to
normal mode or change to Values or either installed preview.
[PR218](https://github.com/SergiiPonomarchuk/isr-mvp/pull/218)
was retargeted to main after [PR217](https://github.com/SergiiPonomarchuk/isr-mvp/pull/217)
merged. PR218 merged at 53072f4 on January 2, 2027.
See the [full 3AK hour](D2-sandbox-refresh-hour.md).
