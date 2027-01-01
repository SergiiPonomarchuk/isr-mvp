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

## What runs

The [review build](../../scripts/stage3/review-build.js) verifies two
Windows trial manifests, their 25 assets, 56 server files and common
npm lock. A is the shared retry fix at a7eb7e5. B adds validation of the shared
watch ledger in the cohort runtime. Both receive the **same** five-file
review adapter. This tests application rollback behind one admission
policy. Do not revert the policy with the worker. A standalone PR214
worker does not implement this entry protocol.

The [private transport](../../scripts/stage3/review-transport.js) runs
two separate Node processes using their locally installed Firebase SDK.
The controller intercepts Chrome on `https://bilim.invalid`, creates
synthetic proofs for preconfirmed pairs and renders the original
interface. The browser sends scoped Strict HttpOnly cookies. Challenge
and login cross workers. The worker network check allows only the
disposable Firestore endpoint. No externally listening entry point or
deployable image is supplied. Operator commands, the simulated identity
authority and Playwright stay outside the payload.

[Admission](../../scripts/stage3/admission.js) uses the same Pacific
ledger on both revisions. Limit ordinary work to 14 requests including
watches, 16 with recovery. Refuse a second watch on the same account and
a seventh overall. The inner coordinator enforces 12 starts per minute
and a 90-second watch. Reserve the settlement before dispatch. Include
stale conditional reads and the cost of refusal. A lost worker holds
its outer slot for 125 seconds and retains the pessimistic charge.
Do not treat the slot timeout as cancellation of a remote RPC.

[The hour](../../scripts/stage3/hour.js) drives six Chrome contexts
through consent, login, session bootstrap, original discussions and
lease renewal. The driver also sends scripted authenticated commands
using each login for deterministic placement, ballots, support, tasks,
review, publication and release. This is a simulated workload. It does
not demonstrate six unassisted human journeys. Start the measured
interval only once six watches are active. Require wall and monotonic
time and reject a heartbeat gap of 60 seconds. Reauthenticate at each
15-minute expiry. Use A/B, B/B, A/A, B/A and finally B/B. Compare
independently observed worker calls after outstanding holds settle.
Report operator setup, verification and recovery separately.

## Backup and restore

The seed checks the original sanitized archive pin, then bounds commits
by encoded size as well as document count. The
[backup](../../scripts/stage3/review-backup.js) verifies 194 membership
maps, all 3,295 member scores and 76 new round overlays. It reads keys
first, then at most 24 historical vector documents or 150 ordinary
documents at once. The 1,900 MiB Java heap exhausted memory both on a
single streamed vector query and on native emulator export. Use the
bounded archive for this exercise. Store only the closed synthetic
baseline. Verify the operator-supplied manifest digest and every page
before creating anything in an empty replacement. Compare all collection
digests after restore.

## Results on January 2

**The second attempt passed the hour.** Six simulated visitors used the
restored population from 21:51:29 UTC on January 1 for 3,759.57 measured
seconds. The longest heartbeat interval was 10,035 ms. All six renewed
four times. There were 30 logins, 232 successful browser watch responses,
one intentionally dropped notification and no recorded browser faults.
A repeated post produced one receipt. The quota test intentionally denied
one post and two detail requests. The draft survived with retry guidance.
There was no automatic resend. Manual retry reused its operation ID and
saved once. Stale sessions failed across workers. Sign-out left zero open
watches and no active adoptions.

| Settled checkpoint | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| First login expiry | 10,598 | 2,366 | 25 |
| Second expiry after reply and reaction | 19,398 | 4,118 | 49 |
| A/A rollback and replay | 22,867 | 4,710 | 55 |
| Third expiry | 25,807 | 5,448 | 73 |
| Fourth expiry | 31,906 | 6,764 | 103 |
| Closed and signed out | 35,826 | 7,537 | 121 |
| Independent worker observer at exit | 35,826 | 7,537 | 121 |
| Remaining ordinary allowance | 3,974 | 8,263 | 15,679 |

The ledger covered 262 rejected conditional updates, including their
stale reads. Four bounded cleanup passes removed 79 expired records.
There were 10 worker starts. Peak sampled combined worker RSS was
445 MiB and aggregate worker CPU was 278 seconds. Neither figure includes
Chrome, the local Firestore JVM or the controller. These are client-side
operation counts. No hosted bill, network egress, index-entry charges
or exact Firestore backend accounting were observed.

Reads are the limiting resource. This exercise consumed 90.0% of the
39,800 ordinary reads available after ring-fencing 200. It used 14,997
more reads than the earlier 3R workload, which differed in authentication,
overlays, admission and traffic. Do not infer an isolated cost per login.
Keep to one supervised hour per Pacific day, with no extra Andim run.
A new unplanned 5,500-read MR1 reservation would already be refused
at the final ordinary balance. Recheck actual headroom before admission.

| Verified artifact | SHA-256 |
| --- | --- |
| Review A | `6e9b3e928e69b6a4d503c0a2333529138b98b131ff5b744cf9ab9cf76e50ffeb` |
| Review B | `8ac0eb7e7a38c7e705b2846be318398b4b316b9302f4a2982c54620274ecd239` |
| Closed 493-page manifest | `99d76ab48e5a82cc735a08df8a8c5c89721960da80f9a23239396e1aa8f838da` |

The printed manifest digest belongs to this run. Overlay creation times
are part of a new backup. Supply the corresponding independently saved
digest for each new restore. The
[recovery driver](../../scripts/stage3/review-recovery.js) checks all
pinned records and permits only the named round to change on top of
the original generation. Later MR1 records also live in the historical
collection names, including 243 new membership documents. Retaining
only collections beginning with `sandbox` would lose those weights.

Both cold restores verified all 25,121 baseline records. After sign-out
the operator verified the original content, captured 278 later records
in memory and tested a missing edit against a separate digest. A second
fresh emulator restored the closed baseline. The withdrawal register
removed one synthetic participant's reaction and receipt before replay.
The operator rebound just the saved profile section and its receipt to
the restored source timestamp after checking the original data. All
277 retained records matched on read-back. The 243 membership weights,
later profile edit and frozen two-ballot result survived. The repeated
withdrawal changed zero records. Sessions, pending challenges, transient
drafts, access grants and adoption leases were excluded. The budget
remained closed. This proves recovery for the rehearsed shapes only.

## Operating review

- Retain the seven candidate runtime permissions in the [Option A
  proposal](D2-sandbox-option-a-controls.md#data-and-index-delta).
  No backup, deployment, pairing or user-administration role belongs
  to the runtime. The emulator cannot verify effective IAM or an
  inherited grant. Verify those separately on a dedicated empty project
  if provisioning is ever approved. A grant must bind the confirmed
  pair, notice version and current epoch. A Google display name alone
  cannot establish identity.
- Keep the 18 proposed field overrides under review. The new cleanup
  uses collection queries on `until` for `sandboxLoginStarts`,
  `sandboxLoginChallenges`, `sandboxLoginProofs` and
  `sandboxEntrySessions` plus the `topics` and `pending` collection
  groups. This path has no separate view document. The earlier worker
  still needs `views`. Check names, ascending collection-group indexes,
  query plans, retention, orphaned scopes and a full-day cleanup drain.
  No rule, permission or index change was applied.
- Keep the 25,121 initial creates over at least two closed Pacific days.
  The later journal, repeated validation, restoration and rehearsal
  require separate capacity. Never combine them in one hosted window
  on these measurements. The pinned document estimate of 216,580,057
  bytes excludes the roster, overlays, indexes and later edits. Require
  measured hosted storage below 0.8 GiB and projected monthly egress
  below 8 GiB before opening. No allowance is assumed available.
- The [existing monthly model](D2-sandbox-option-a-controls.md#cost-and-admission-policy)
  uses $0.715 plus $0.1044 per active instance-hour for its higher case.
  Sixteen active hours remain approximately $2.39 per month. If all
  16 hours ran with two billed instances, 32 instance-hours would be
  about $4.06, above the proposed $3 suspension threshold. Two local
  processes are a compatibility test. They do not establish billed
  overlap, hosting cost or an enforceable spend cap. No rate refresh,
  real cloud usage or funding approval was requested.
- Keep admission closed on unverified identity, unresolved cost drift,
  any lost journal entry, incompatible image, interrupted hour or failed
  purge. Restore data only to an isolated copy, remove sessions and
  require a separate decision to reopen. The trial still needs a named
  lead, deputy, independent reviewer, private contact, retention and
  deletion terms, visitor notice, device tests and an operator runbook.
  Explain that edits are attributable and removal preserves frozen votes
  and the numerical inputs to past decisions.

## Reproduction

Use the [3AF prerequisites](D2-sandbox-shared-entry.md#reproduction)
on drive A with a fresh, empty, deny-all demo Firestore emulator on
`127.0.0.1:18169` and a pinned archive. Work only on throwaway directories.
Set the project and emulator variables exactly as in 3AF. Use installed
Chrome via `STAGE_CHROME`, Playwright and the functions modules on
`NODE_PATH`. Do not point these commands at either preview. Use the
same Windows checkout line endings for the pinned builds.

1. In a Windows worktree at `a7eb7e5`, build revision A with
   `node scripts/stage3/build.js $a trial 15169`. Build B from this
   review in a second directory `$b`. In each output directory run
   `npm ci --offline --omit=dev --ignore-scripts --no-audit --no-fund`
   with the primed drive A npm cache. From the review checkout run
   `node scripts/stage3/review-build.js $a $b`. Verify both digests.
2. Run `python -B scripts/stage3/seed_population.py --cohort --roster --full --backup $archive`,
   then `node scripts/stage3/review-backup.js $backup` with a new
   directory. Retain its printed SHA-256 separately as `$pin`. Stop on
   any failure. The initial seed and overlay writes are create-only.
3. To prove the cold restore, stop the disposable emulator without
   exporting, start an empty one and run
   `node scripts/stage3/review-backup.js $backup $pin`. Once verified,
   run `node scripts/stage3/hour.js $b $a --review`. Keep the machine
   awake for the complete measured hour and final settlement.
4. After the successful closed exit, run
   `node scripts/stage3/review-recovery.js $backup $pin $exchange`
   with a new exchange directory. Keep the operator process running.
   Only after its journal-ready message, replace that disposable emulator
   with a fresh empty one at the same guarded endpoint. Signal it from
   a second shell with `New-Item -ItemType File -Path (Join-Path $exchange 'empty')`.
   Wait for verification, then stop the disposable process without export.
   This synthetic test uses a memory-only journal. A production recovery
   design would require independently protected durable storage and a
   separate withdrawal register.

## Status log

2027-01-01. PR214 merged at d348129. Offline work authorized.

The first attempt encountered a 503 during simultaneous discussion
refreshes after a reply and reaction. The emulator recorded repeated
stale update preconditions. Revise only the ledger's conditional
edit on a definite precondition failure. Use up to 40 attempts and
a randomized delay capped at 510 ms per retry. Keep uncertain work
charged. A 13-conflict fixture and four previous reliability tests passed.
A later workstation interruption tripped the heartbeat assertion.
Exclude that attempt. The temporary Windows stay-awake request on
the rerun ended with its process.

2027-01-02. Both revised builds passed the hour, rollback and recovery
checks. The earlier two-tab authentication regression also passed.
All disposable emulator processes stopped. The installed preview,
fallback and normal mode stayed separate. Values remained disabled.
No infrastructure or real identity was activated.
The Windows suites passed 598 Node and 443 Python tests with seven and
four skips respectively. Verified the active handoff links and preserved
the historical archive. [PR215](https://github.com/SergiiPonomarchuk/isr-mvp/pull/215)
is open on `codex/bilim-3ag`.

2027-01-02. PR215 merged at 8948845. The owner authorized
[Stage 3AH](D2-sandbox-read-recovery.md) offline. Infrastructure stays closed.
