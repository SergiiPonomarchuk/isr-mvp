# Bilim Stage 3I | Six-person Firestore workload

## Approved scope

Run the [six-account scenario](D2-sandbox-cohort.md) with the
[shared controls](D2-sandbox-session-cost.md) in a disposable sandbox.
Keep infrastructure on hold. No providers, normal mode, persistent
preview, Values automation, live data or cloud configuration changes.

## Acceptance plan

* Verify the history projection, restore the 15,803 non-provider records
  and keep setup and independent assertions separate from participant work.
* Measure successful and rejected operations from sign-in to exit, including
  real-time messages and edits, concurrent views, focus, renewal, a dropped
  watch, reconnection, voting, tasks, review and corrections.
* Exercise both MR1 cities, replay, Join and cutoff, fallback and restart.
  Report actual cost and admission requirements separately. Retain the
  existing ceilings, recovery buffer and authorization checks.
* Compare the SDK counts with the ledger. Test quiet traffic against the
  remaining daily capacity and include the cleanup and recovery path.
  Report measurement limits and any work refused.

## Decision

**Keep external testing on hold.** The complete reordered journey fit,
but ordinary reads had only 2,158 left. A normal user cannot control the
order of other people's Join and publication requests. The first order
failed the reservation check. A longer visit could also exceed the budget.

| Count | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| Ordinary threshold | 39,800 | 15,800 | 15,800 |
| SDK operations in the completed run | 37,642 | 6,436 | 38 |
| Ledger | 37,590 | 6,429 | 38 |
| Remaining against ordinary threshold, using SDK counts | 2,158 | 9,364 | 15,762 |
| One-hour quiet traffic scenario with the same active work | 42,118 | 7,000 | 38 |

The final remaining amounts measure capacity against the threshold,
including operations in the recovery drill. The rehearsal deliberately
closed admission before sign-out. Remaining capacity does not reopen it.

## Method

The [mixed run](../../scripts/stage3/mixed.js) uses two loopback servers
in one Node process, six synthetic accounts and two separate Firestore SDK
clients on the same disposable database. The account server uses the shared
policy, session, confirmation and watch logic from Stages 3G and 3H. The
other client supplies test fixtures, policy changes, fault injection and
read-only assertions. Only the participant client contributes to the totals.
The original [cohort script](../../scripts/stage3/cohort.js) runs without
the shared adapter when the mixed flag is absent.

The first attempt found 38 imported participant entries, corresponding
to 19 distinct IDs and 18 public membership rows. The sixth candidate
lacked a membership row and correctly received 403. The rehearsal now
deduplicates by string ID and selects the first six confirmed members
in discussion order. A fresh seed is required for an acceptance run.
The imported history and authorization rule remain unchanged.

One moderator has an independent review grant. All six visitors start
with their own accounts. The original discussion supplies one simultaneous
90-second wait and one explicit renewal for each account. The five-person
follow-up preserves the 29% and 30% voting checks. Four participants open
six views, including three views of the same login across two listeners.
One watch disconnects, five receive a change flag, and the returning
visitor requests the missed version. All six check the round and refresh
the discussion. The sixth account also checks outsider denial.
One Chrome session checks the fallback. Other interactions use the same
HTTP commands with synthetic credentials. No external sign-in is involved.

The independent [SDK probe](../../scripts/stage3/session-cost.js) counts
returned documents, point lookups, at least one read per empty query,
delivered snapshot callbacks and attempted transaction mutations, plus
direct session and grant writes. It includes both reservation and settlement.
A failed or retried transaction can contribute attempted operations even
when it leaves no changes. These are logical operation counts. Invisible
SDK reconnects, index scans, transport, storage, compute time and real
authentication billing are outside the measurement.

Setup is separate. The pinned 24,953-document source produced 15,803
create-only writes and 15,803 document readbacks including all 9,150
profiles. The offline MR1 path does not consume historical provider vectors.
Do not schedule that seed load inside the measured participation day.

## Why the order matters

The original order published Andim before Bilim Join. After the mixed
interaction, publication and Join preparation, the independent count was
25,389 reads, 5,825 writes and 24 deletes. The ledger had charged 25,362
reads, 5,824 writes and 24 deletes. Its 14,438 ordinary remaining reads
fell 1,067 short of the 15,505-read Join reservation. The rehearsal stopped
at the admission check before requesting that Join. The shortfall against
the independently observed count was 1,094. This was a capacity finding,
separate from the voting-support cutoff.

The repeat used a fresh seed and moved Bilim Join and its cutoff checks
ahead of Andim publication. No budgets, voting rules, profile data or
server permissions were relaxed. Both issues were checked before either
was created. Each calculation still used all 9,150 profiles.

| New request | Reads needed at admission | Writes needed at admission | Latest ordinary read count allowing it |
| --- | ---: | ---: | ---: |
| MR1 Check with a warm roster | 5,505 | 4 | 34,295 |
| MR1 Create | 5,505 | 5,202 | 34,295 |
| MR1 Join | 15,505 | 5,202 | 24,295 |

These limits include three initial access reads and two ledger reads and
writes. The shared exercise ceiling is 40,000 reads and 16,000 writes and
deletes each. The ordinary admission path leaves 200 of each for recovery.
A smaller actual cost is known only after settlement. A suspended worker
can leave the full reservation charged.

## Observations from the completed run

* All six dashboards opened. The second device restored its binding.
  Revoked access and a stale lease were refused. The six simultaneous
  quiet waits ran for 90.595 seconds and consumed 108 reads and 12 writes.
  The explicit renewal cycle consumed 66 reads and 24 writes.
* The follow-up retained one original post after replay. Reply and reaction,
  the 29% and 30% transitions, duplicate ballot, assignments, completion,
  independent Contribution review, frozen result, owner export and stale
  correction checks all passed. The original discussion timestamp matched.
* Bilim started with 243 members. Join at 20,155 ledger reads succeeded,
  consuming 749 reads and 254 writes. The next attempt after voting support
  returned 403 and the entire round matched. Andim published all 4,994
  members. At 26,402 ledger reads, an outsider attempting to join the open
  Andim round received 429. The round update timestamp did not change.
  That phase includes switching to the confirmed outsider. The second
  Bilim publication retained 243 members.
* The fallback's cold directory request repeats a roster scan. Before the
  fallback, the observed total was 27,377 reads. The fallback session and
  directory added 9,181. Chrome restored the existing profile without an
  additional directory call or external request. The primary restart
  preserved the view, later edit and one durable receipt. At that point,
  no new ordinary MR1 Check, Create or Join could reserve its allowance.
* The expiry sweep found nothing due. Closed admission blocked edits and
  dashboard work. Existing views could still check the session, release
  and sign out. No receipt was created for the rejected save.

| Phase | Reads | Writes | Deletes | Reads outside ledger | Writes outside ledger |
| --- | ---: | ---: | ---: | ---: | ---: |
| Six sign-ins | 18 | 18 | 0 | 0 | 0 |
| Cold roster | 9,153 | 2 | 0 | 0 | 0 |
| Six directories | 66 | 12 | 0 | 0 | 0 |
| Adoption race and stale leases | 142 | 40 | 2 | 0 | 0 |
| Six dashboards | 865 | 24 | 0 | 6 | 0 |
| Second device and revocation | 41 | 10 | 0 | 3 | 1 |
| Six imported discussion views | 192 | 42 | 0 | 0 | 0 |
| Six quiet waits | 108 | 12 | 0 | 0 | 0 |
| Six renewals | 66 | 24 | 0 | 0 | 0 |
| Follow-up and invalid submissions | 93 | 10 | 0 | 0 | 0 |
| Six tabs, disconnect, message and reconnect | 386 | 69 | 0 | 0 | 0 |
| Focus and six content refreshes | 438 | 56 | 0 | 0 | 0 |
| Replay, reply, reaction and refresh | 151 | 19 | 0 | 0 | 0 |
| Proposal, support, ballots and result | 860 | 92 | 8 | 0 | 0 |
| Task lifecycle and independent review | 537 | 64 | 8 | 8 | 0 |
| Profile edits, moderation and export | 621 | 38 | 0 | 10 | 0 |
| Bilim and Andim checks | 5,675 | 6 | 0 | 0 | 0 |
| Bilim publication, stale denial and replay | 674 | 259 | 0 | 0 | 0 |
| Join preparation | 96 | 22 | 6 | 0 | 0 |
| Bilim Join | 749 | 254 | 0 | 0 | 0 |
| Support and closed Join | 291 | 13 | 0 | 0 | 0 |
| Andim publication | 5,207 | 5,006 | 0 | 0 | 0 |
| Late Join reservation refusal | 27 | 7 | 2 | 0 | 0 |
| Additional Bilim check and publication | 921 | 258 | 0 | 0 | 0 |
| Fallback session and cold directory | 9,181 | 7 | 0 | 3 | 0 |
| Fallback dashboard and Chrome | 423 | 13 | 0 | 2 | 0 |
| Fallback edit, restart and replay | 477 | 22 | 0 | 2 | 0 |
| Expiry sweep | 6 | 2 | 0 | 0 | 0 |
| Refusals, recovery, release and exit | 178 | 35 | 12 | 18 | 6 |
| **Total** | 37,642 | 6,436 | 38 | 52 | 7 |

### Reconciliation

The 52 reads outside the ledger correspond to 21 initial reads on seven
sign-outs, nine reads on three role refusals, three reads on the fallback
MR1 Check refusal and 19 policy rechecks after dashboards and privileged
operations. The seven sign-out markers explain the seven writes. Those
checks and sign-outs are necessary. Budgeting them should preserve recovery
at exhaustion. This result applies to this trace only.

### Longer visits and next offline work

The one-hour row replaces the single measured interval with 40 intervals
and the single renewal cycle with five at minutes 10 through 50.
The increments are 39 × 108 + 4 × 66 = 4,476 reads and 39 × 12 + 4 × 24 =
564 writes. This estimates demand before denials, 2,318 reads beyond
ordinary capacity. It assumes uninterrupted valid subscriptions. It is
an extrapolation from real short waits. It does not measure a full hour,
a second large Join, or any additional focus or grant refreshes. In
particular, a watch grant carries the lease expiry when the view was read.
Check renewal across the initial 30-minute lease before relying on
continuous notifications for a full hour.

1. Size Join reservations from trusted membership and revision data. Verify
   both again in the transaction. Keep the conservative large-public bound
   when the size is unknown. Repeat both orders, concurrent Join and a
   membership change between reservation and commit.
2. Account for the missing policy and sign-out operations, including
   refused requests. Keep sign-out available at exhaustion.
3. Rehearse a return visit without the optional second directory scan.
   Test a full lease renewal and loss of access while watching. Keep
   separate figures for a cold fallback that really needs the roster.

## Reproduction

Use the [Stage 3C setup](D2-sandbox-cohort.md#reproduction). Supply local
Chrome in STAGE_CHROME and the existing functions and Playwright dependencies
in NODE_PATH. Open an empty Firestore emulator with the sandbox deny rules
on loopback 18169. Leave 15169 and 15170 free. No Auth emulator or keys.

    $env:GCLOUD_PROJECT = 'demo-isr-sandbox'
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:18169'
    python -B scripts/stage3/seed_population.py --cohort --backup 'A:/ISR/mvp/dbbackup/d1-20261114-123138'
    if ($?) { node scripts/stage3/cohort.js --mixed }

Run on a fresh instance. A prior budget or profile lease blocks the mixed
run. The test records counts only. It leaves no public listener after exit.
Stop the disposable emulator after measurement. Run the project suites
without emulator variables. Never point this exercise at a saved preview.

The [Stage 3J follow-up](D2-sandbox-admission.md) repeats both orders with revised reservations and accounting.

## Status log

2026-12-30. PR190 merged at `5f48027`. The imported candidate mismatch
was caught by the membership guard. A fresh run reached the original
order's Join limit. A separate fresh run passed the complete reordered
journey, including the two distinct refusal paths and fallback Chrome.
All nine focused tests passed. Node passed 516 tests with seven skipped.
Python ran 447 tests with four skipped.
No provider requests, infrastructure changes, normal data access, preview
switch or Values scheduling. Both application listeners and the disposable
emulator stopped.
