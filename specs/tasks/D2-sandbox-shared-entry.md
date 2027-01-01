# Stage 3AF | Shared sandbox sessions and ISR parity

## Approved plan

Follow the [Option A sequence](D2-sandbox-option-a-plan.md) after PR213
and the [3AE handoff](D2-sandbox-authenticated-entry.md). Keep the
external service closed. Use only the existing demo project, deny rules,
one fresh disposable loopback Firestore emulator and synthetic proof
doubles. Preserve normal mode, the local preview and fallback. No
provider calls, scheduled Values work, cloud configuration or deployment.

1. Bind the authenticated request contract to two independent processes.
   Share one-use challenges, session, policy and budget state in the
   emulator. Extract trusted actor dispatch below existing target guards.
   Keep identity, clock, target and ledger inputs out of browser JSON.
2. Race challenge use and adoption. Verify cross-process session recovery,
   exit, revocation before transaction and before disclosure, and expiry.
   Exercise shared admission at quota pressure, conservative accounting
   on interruption, closure and bounded cleanup. Keep recovery capacity.
3. Use the pinned 9,150-profile roster. Compare the selected members,
   component scores, evidence and final ISR weights against the direct
   offline calculation for Bilim and Andim. Check Join and reject stale
   inputs. Keep the embedding space offline.
4. Rerun entry regressions and repository tests. Record the tested scope,
   costs, remaining limitations and next decision in the active handoff.
   Stop the disposable emulator without export. Leave the full two-revision
   and one-hour acceptance exercise for 3AG.

## What changed

- [Sandbox operations](../../functions/sandbox/operations.js) now separate
  actor validation from the business handlers. The existing entry keeps
  its issuer and audience checks. The new internal binding requires a
  sandbox database and a server-resolved actor. It never constructs demo
  Firebase claims from the visitor's JSON.
- [Shared entry](../../scripts/stage3/shared-entry.js) uses the same
  [request checks](../../scripts/stage3/entry-worker.js) and [identity
  predicates](../../scripts/stage3/identity-contract.js) as 3AE. The
  harness starts from a confirmed pair. Challenge, used proof, rate
  window and session records are held in the disposable database.
  Cookie secrets, challenge references and proof identifiers use digests
  for lookup. Two processes can resolve the same login without a shared
  JavaScript object. No listener was added to the application.
- The [runtime](../../scripts/stage3/cohort-runtime.js) fixes the paired
  budget namespace, checks the existing demo target and uses the pinned
  roster. The same Pacific-day ledger reserves for authentication,
  commands and cleanup. It checks policy, session, generation and
  closure against the transaction and before disclosure. Lease-bearing
  responses also recheck both sides of the adoption.
- [MR1 scoring](../../scripts/stage2/mr1-matching.js) and [sandbox Join](../../functions/join-issue.js)
  reject an absent or foreign offline embedding space. The normal Join
  branch keeps its original handling. Normal and local targets are
  unchanged. The paired operator uses a separate identifier check before
  the existing [withdrawal transaction](../../scripts/stage3/withdraw-access.js).

## Evidence

The [driver](../../scripts/stage3/shared-check.js) created two separate
Node processes with independent Firestore clients and a third client
for setup and assertions. Each worker received private synthetic identity
proofs over test IPC. A socket guard refused destinations other than
the loopback emulator. The cohort seed verified the pinned 24,953-document
source, excluded historical provider vectors, added 92 roster chunks and
read back 15,895 documents including all 9,150 users.

| Exercise | Required observation |
| --- | --- |
| Login | Simultaneous exchange of one challenge yields one session. A different pair cannot use the cookie. Six starts across both workers count against one subject. The seventh is throttled. |
| Adoption | Concurrent adoption of #4186 yields one success and one conflict. Foreign renewal fails. The other worker can resume and release. Login remains valid across process replacement. |
| Revocation | Revoking before the adoption transaction leaves no lease. An old invitation stays invalid after re-enabling. Revocation and exit before disclosure each withhold the pending reply. A stale generation blocks the directory. |
| Withdrawal | Withdraw while a lease-bearing response is in flight. Release #3976 only for its holder, deny the old account and transfer to a fresh lease. Repeated withdrawal cannot evict the new holder. |
| Quota and cleanup | A terminated worker cannot silently refund a reservation. Enforce the shared limit, preserve recovery for release and exit, then remove expired authentication records in bounded pages. A second sweep removes zero records. |

### Scoring comparison

The worker used the compact roster. The reference used the full
eligible-profile query with the same issue text, location and clock.
Both share the existing scoring formulas. The comparison checks selection,
cohorts, direct and social evidence, relevance, expertise, reviewed
Contribution, member ISR scores, round weights, issue and discussion
fields and the frozen Contribution snapshot. A synthetic completed
action and review were included for each city.

| Public | Direct | Indirect | Members checked | Differences |
| --- | ---: | ---: | ---: | ---: |
| Bilim | 41 | 202 | 243 | 0 |
| Bilim after Join | 41 | 202 | 244 including one explicit joiner | 0 |
| Andim | 1,013 | 3,981 | 4,994 | 0 |

The second Bilim Join returned the existing membership and kept revision
one. The comparison establishes parity with the current calculator.
Independent validation of the underlying scoring assumptions is separate.

### Quota accounting

The worker ledger and the independent SDK observer agreed on every
measured checkpoint in the final run. Counts include reservations,
settlements and attempted transactional operations. The seed, operator
actions and independent reference reads belong to the test harness.
These counts describe one rehearsal and can vary with contention.
They are neither a hosted invoice nor a full-hour capacity estimate.

| Cumulative through | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| Login and admission | 139 | 66 | 2 |
| Adoption and restart | 269 | 100 | 4 |
| Revocation, logout and stale generation | 461 | 175 | 7 |
| Bilim, Join and Andim comparisons | 13,182 | 5,748 | 9 |
| Withdrawal and reassignment | 13,353 | 5,800 | 12 |

**Separate fault cases.** Terminating a worker after reservation left
18 reads and two writes charged. Restart recovered the session.
An earlier run reserved 24 reads even when a session lookup needed no
lease. That denied the winning request at disclosure. Reserve four
reads per attempt for the ledger, generation, grant and session, plus
two only when checking a lease. Retain the four-attempt ceiling and
two reads for booking and settlement.

The driver deliberately set the read counter to 39,768. One of two
18-read reservations fit below the 39,800 ordinary limit. At 39,782
the first lookup fit but disclosure did not. The response contained no
private result. Under administrative closure, ordinary work stopped
while release and exit completed. The artificially loaded ledger ended
at 39,823 reads out of 40,000. The operator removed the artificial load
before testing expiry. Cleanup separately cost 35 reads, six writes and
21 deletes including the no-op sweep. A final inspection confirmed no
remaining sessions or profile leases.

### Isolation and limits

The first attempt blocked an unexpected socket before any outside
connection succeeded. The worker process had not inherited the metadata
detection setting. Set it explicitly in the parent and children. The
final guarded run observed no attempted outside connections. No live
project, model endpoint or real sign-in was used.

All 25 trial browser assets matched the prior build byte for byte.
The same 56 server paths and module inventory remain. Four server files
changed for trusted dispatch, the shared runtime and offline scoring
guards. The rebuilt loopback manifest SHA-256 was
`01519ee78efc8930dad035bfe73d09563cf44929931221a4cd5dcec368701e1a`.
Neither the test driver nor the new paired session adapter was packaged.
The installed preview and fallback stayed untouched.

The two-process test starts with synthetic preconfirmed pairs and
uses the 3AE request handler over private IPC. The separate Chrome test
still uses the intercepted 3AE fixture. Real signature checks, browser
transport against the persistent authority, the complete notification
workload, release packaging, two compatible revisions and the timed
six-person rehearsal remain separate. No invitation or hosting approval
follows from this test.

## Reproduction

Use an empty Firestore emulator bound only to 127.0.0.1 port 18169,
project `demo-isr-sandbox`, database `(default)` and the repository's
existing deny rules in `firestore.sandbox-emulator.rules`. Follow the
[cohort setup](D2-sandbox-reliability.md) on drive A. Never use a
persistent preview or a nonempty target. The test requires Node 22,
the functions dependencies on NODE_PATH and the pinned archive.

```powershell
$env:GCLOUD_PROJECT = 'demo-isr-sandbox'
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:18169'
$env:METADATA_SERVER_DETECTION = 'none'
$archive = 'A:\ISR\mvp\dbbackup\d1-20261114-123138'
python -B scripts/stage3/seed_population.py --cohort --roster --backup $archive
if ($LASTEXITCODE) { throw 'Seed failed' }
node scripts/stage3/shared-check.js
if ($LASTEXITCODE) { throw 'Shared checks failed' }
```

Shut down this disposable process without exporting. Repeat the
[entry browser rehearsal](D2-sandbox-authenticated-entry.md#reproduction)
and run [the additional guard tests](../../functions/test/sandbox-shared-entry.test.js)
as part of the Node suite. The next stage is
[3AG offline](D2-sandbox-option-a-plan.md#offline-implementation-sequence).

## Status log

2027-01-01. Merged PR213 at 8a211f1. Two-process rehearsal passed on a
fresh cohort, including quota refusal and cleanup. The disposable
emulator stopped without export. Values automation remained disabled.
The two-tab Chrome regression and 13 focused Node tests passed. Full
Windows suites passed 591 Node tests with seven skips and 443 Python
tests with four skips. The final default-database guard was also checked
against the actual disposable client before shutdown.

2027-01-01. Merged PR214 at d348129. The owner authorized
[3AG](D2-sandbox-revision-hour.md) offline. Infrastructure stays on hold.
