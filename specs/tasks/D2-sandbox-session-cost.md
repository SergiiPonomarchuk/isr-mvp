# Bilim Stage 3H | Offline session and notification costs

## Approved scope

Continue [Stage 3G](D2-sandbox-shared.md) with disposable synthetic identities,
demo-isr-sandbox on loopback 18169 and an empty database. No activation,
normal data, persistent preview, provider or Values scheduler work.

## Acceptance plan

1. Measure document operations for sign-in, session lookup, a quiet watch,
   three tabs, change delivery and repeated reconnects on PR189 and the candidate.
   Include policy, view, lease, listener and reservation activity. Report
   assumptions and gaps separately from measured work.
2. Reduce unnecessary reads and writes. Bound concurrent watches per account
   across workers and throttle repeated reconnects. Maintain session, policy,
   lease and profile checks, notification privacy and recovery under failure.
3. Rehearse bounded, idempotent expiry cleanup. Keep valid records and prevent
   reuse after logout. Check refused and interrupted work and rerun Stage 3G.
4. Test offline and report the impact on the existing trial budget. Keep
   infrastructure on hold.

## Results

The [HTTP benchmark](../../scripts/stage3/session-cost.js) uses two service
instances, synthetic identities and the same disposable database. It counts
document reads, delivered listener snapshots and attempted mutations at the
SDK boundary separately from the application ledger. The fourth tab and
the reconnect limit are tested separately from the matched workloads.

| Workload | PR189 reads / writes | PR189 ledger | Stage 3H reads / writes | Stage 3H ledger |
| --- | ---: | ---: | ---: | ---: |
| First sign-in | 2 / 2 | 0 / 0 | 3 / 3 | 3 / 3 |
| Session check after adoption | 13 / 2 | 9 / 2 | 12 / 2 | 12 / 2 |
| One quiet watch | 23 / 4 | 18 / 4 | 18 / 2 | 18 / 2 |
| Three tabs receive one change | 72 / 12 | 57 / 12 | 57 / 6 | 57 / 6 |
| Six reconnects with an old version | 130 / 24 | 100 / 24 | 90 / 12 | 90 / 12 |
| One throttled reconnect | No account limit | — | 4 / 1 | 4 / 1 |

These are observed logical operations. The count for early delivery can
vary with listener callback order on PR189. The comparison excludes fixture
creation, the simulated topic write, assertions and the separate content
refresh after notification. There were no deletes in the table.

### Cost and behavior

* The quiet interval increases from 25 to 90 seconds. Delivery remains
  event-driven. An old topic version skips three subscriptions. The worker
  still checks the verified identity, policy generation, session, adoption,
  lease and profile before releasing a flag. It runs the session handler
  within the watch reservation and checks access again before settlement.
* Session issuance includes the policy lookup, view and ledger in one
  budget decision. One extra read and write at first login make this cost
  visible. Simultaneous workers can contend on the first view. Only view
  issuance permits up to three ledger transaction attempts with one view ID.
  A successful retry includes prior attempt reads. Ordinary business
  reservations keep their single attempt and uncertain costs remain charged.
* [Watch limits](../../scripts/stage3/session-limits.js) share the existing
  daily ledger lock. The rehearsal allows three open watches and twelve
  starts per rolling minute per invited account within a Pacific day. The
  fourth tab and a reconnect burst received 429. Manual refresh and the
  existing focus action remain available. There is no automatic retry loop
  on refusal. A disconnected watch releases its slot on settlement. A
  crashed worker leaves its slot until the deadline plus five seconds.
  Old slots are discarded on the next admission. A quiet wait ends at
  Pacific midnight so the next request needs the new ledger.
* A quiet tab for an hour would go from 144 to 40 completed waits. At
  the measured rates this means **3,312 to 720 reads** and **576 to 80 writes**. This projection assumes a valid lease, no changes, no renewals
  or network interruptions and ignores request latency.
* Six simultaneous quiet tabs for an hour would add 4,320 reads and 480
  writes. As a stress comparison, stacking this on the earlier 35,438-read
  [cohort](D2-sandbox-workers.md) gives 39,758 reads. That leaves just 42
  before the ordinary 39,800-read admission ceiling, with 200 more reserved
  for recovery. The earlier cohort used a different adapter. The combined workload
  still needs a direct measurement. Larger
  reservations can refuse earlier. Do not approve external traffic from
  these numbers.

### Expiry rehearsal

The only cleanup entry point is an internal function of the guarded
worker runtime. There is no HTTP command, scheduled job or TTL activation.
One transaction selects up to twelve expired entries in each of four
categories. Full paths and timestamps are checked before deletion.
Deleting a parent does not erase its children. Each group is swept
independently, including orphaned topic and confirmation grants.

| Exercise | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| First page | 18 | 2 | 15 |
| Remaining page | 8 | 2 | 3 |
| Repeat | 6 | 2 | 0 |
| Expired child records after logout | 13 | 2 | 8 |

Closing the ledger blocked cleanup. A current session and an unrelated
record survived. Logout preserves a minimal inactive marker with a digested
document key. A new request with the same login could neither resolve a
view nor obtain a new one after cleanup. Marker removal needs a proved
upper bound on identity reuse. A separate login remained independent.

### Reproduction and limits

Follow the [disposable setup](D2-sandbox-workers.md#reproduction). Start
each command on its own new empty emulator with deny rules. The cost
exercise includes a real 90-second wait.

    node scripts/stage3/session-cost.js
    node scripts/stage3/workers.js

For the baseline, copy only the benchmark file into a disposable checkout
of `ec48149` and run the first command. The benchmark detects the absence
of the cleanup helper and skips Stage 3H assertions. The benchmark uses
two HTTP servers in one process. The independent worker rehearsal uses
separate Node processes, including fault injection and restart.

The ledger controls admission. Failed identity checks,
invalid views, logout at exhaustion, failed ledger transactions, privileged
rechecks, invisible SDK reconnects, index operations, bandwidth and compute
time are outside the full comparison. Long waits can occupy request capacity.
The bounded cleanup queries may encounter unrelated collection groups. An
entire page of unrelated rows could delay eligible data. A deployment
would need dedicated expiry indexes or an isolated queue, retention terms
for logout markers and independent ingress limits. No cloud pricing or
billing was queried.

Next run a mixed six-person workload with real-time edits, renewals, focus
changes, dropped connections and shared session accounting. Verify remaining
capacity for publication and Join before considering any infrastructure.
Keep the local preview, fallback and normal mode separate.

The [Stage 3I rehearsal](D2-sandbox-mixed.md) measures the combined journey and remaining capacity.

## Status log

2026-12-29. PR189 merged at `ec48149`. The HTTP comparison, cleanup,
Pacific boundary, full two-process interruption and recovery tests passed.
The first concurrent sign-in rehearsal exposed a shared issuance conflict.
The bounded view transaction resolved it. The first parallel Windows suite
hit the independent Contribution fixture's one-minute lease. No change
to that fixture or the application expiry rules. Infrastructure remains on
hold. No model requests, normal data or Values automation.
