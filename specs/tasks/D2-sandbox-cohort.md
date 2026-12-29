# Bilim Stage 3C | Offline multi-user rehearsal

See [Stage 3E](D2-andim-publication.md) for the latest large-public results. The measurements below describe the earlier build.

> Historical results before PR184. The [Stage 3D rerun](D2-sandbox-decision.md) supersedes the membership, publication and quota figures for the corrected roster. The earlier Andim publication no longer fits.

The [approved scope](D2-external-testing-readiness.md) is an offline trial of the
integrated interface, shared participation rules, [population optimization](D2-population-comparison.md)
and resource limits. It authorizes no hosting, billing, authentication provider,
rule, normal-mode, scheduled job, invitation or live data change.

## Result and scope

The [exercise](../../scripts/stage3/cohort.js) uses five simulated participants
and one moderator with an independent review grant. Six HTTP sessions exercise
the shared integrated command handlers. One Chrome session checks the original
interface on the fallback. Two loopback servers run in a single process, each
with its own session views and state, against one disposable Firestore emulator.
They share a synthetic account authority. This is a functional rehearsal, not
a distributed load test or a real Google sign-in.

[Seed preparation](../../scripts/stage3/seed_population.py) verifies the complete
24,953-document sanitized projection against the original manifest. It creates
and reads back 15,803 documents, including every one of the 9,150 profiles,
194 discussions, 1,696 messages, 1,188 actions and the remaining issue and
public history. Only the 9,150 provider vector documents are omitted. Offline
MR1 calculates its own features. An imported topic supplies real membership
shapes. Some participant lists contain string and numeric forms of the same
ID. The test deduplicates IDs before selecting the six people. A separate
five-member public supplies controlled weights for the 30% boundary.
Imported deadlines, history and profile documents remain intact.

| Exercise | Observed result |
| --- | --- |
| Simultaneous adoption | Two users asked for the same profile. One received it, the other received 409. Old lease renewal and release failed. Six unique profiles then opened their dashboards. |
| Second device and access | A second session restored the existing binding. Another adoption, wrong origin, expired or revoked identity and requests after sign-out were refused. |
| Discussion and refresh | Outsider reads and posts and forged authorship were refused. A watch delivered an update. Replaying the original operation left one message, its reply and reaction. |
| Support and voting | 29% remained below threshold. 30% allowed start and finish after confirmation. Duplicate ballot delivery was idempotent. The unit test also covered 31%. |
| Task and Contribution | The winning step created a task, changed hands twice, progressed and completed. Ordinary participants and the performer could not approve. An independent reviewer approved. The frozen result remained identical. |
| Privacy and correction | Owner lookup traced an account across a rename. Export excluded account identity. An old correction preview could not overwrite a later edit. |
| Independent issues | Two overlapping drafts carried their own population generations. A changed pointer blocked publication. Replaying Create returned the same topic. Bilim selected 209 and Andim 4,585 members. One Join raised Bilim to 210. First voting support closed Join. |
| Fallback and recovery | The original interface on the second listener restored the adopted profile. The fallback used the original directory scan with new MR1 publications disabled. An edit there survived the primary restart and replay of an older save. A stale view was rejected. The durable receipt occurred once. |
| Quota closure | An operation that could not reserve its full allowance was refused. With the gate closed, a new edit returned 429 and produced no receipt. Recovery, release and logout remained available. |

The proposed trial binds an account to one profile in a round at the first committed
support or ballot. A release, profile switch or different holder cannot take over
that vote. The review check compares both the completion account and the performer
profile. These are **test-only settings**. The local role-switch regression still
allows one test visitor to exercise multiple people. Final external rules need
owner approval.

## Findings during the run

The account picker used to list the entire directory before checking for a valid
lease. The fallback's conservative reservation of 10,200 reads for that call
blocked a return visit under quota pressure. The account build now checks the
session first. The browser test asserts a dashboard response containing the later
edit, an initialized Refresh control, a working Profile modal, zero directory calls
on recovery and no external requests. The separate first-visit browser tests
cover the other branch. The local picker remains unchanged.

Two initially similar library titles changed the related-issue set between Check
and Create. The second publication was correctly refused. The final parallel
exercise uses distinct titles with the same scoring terms redistributed between
title and description. The population digest and related-issue checks both remain
in force. Users with overlapping proposals must recheck after a conflicting publication.

## Quota and failure boundaries

The [offline budget](../../scripts/stage3/cohort-runtime.js) keys a ledger by
exercise and Pacific calendar day. Both listeners share it. It reserves a
command allowance in a transaction before work and settles against the operation
meter afterwards. A missing settlement retains the reservation. The measured
path includes transaction attempts, repeated submissions, both directory loads,
dashboard and watch revalidation, and ledger traffic. It reserves 20% of each
nominal daily operation allowance and a further 200 operations in each category
for recovery. Batch import and cleanup require separate planning days. The
proposed 15,000 and 10,029 seed writes fit on separate days.

| Metered point | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| Before the second listener loads the directory | 23,493 | 5,371 | 24 |
| Complete cohort including fallback and restart | 33,515 | 5,432 | 36 |
| Proposed daily operational ceiling | 40,000 | 16,000 | 16,000 |
| Remaining under that ceiling | 6,485 | 10,568 | 15,964 |

This is one controlled run. The simulated ledger covers the trial on its own
day, not the preceding 15,803-document import. Setup and recovery exercises
must never silently share a full day of allowance with external participation.

The meter excludes test setup, independent assertion reads, separate local regression,
real Auth traffic, index-entry charges, storage and network. There was one large
publication and one small-public Join. Do not extrapolate to repeated Andim joins.
The previous large Join cost 13,766 reads. A further cold roster scan costs at least
9,150. Neither fits in the measured remaining read margin. Keep the trial supervised.

Ceilings are exercise-specific estimates. Unexpected query fan-out is detected
after the read and can close the gate. A rejected admission still needs a ledger
read. A hard cloud spending limit cannot be inferred. Before external use, bind
the ledger to a single trusted project and database, bound query pages and retries,
test contention across processes, persist or reconstruct confirmations and watch
versions, and verify policy changes during in-flight commands. The restart drill
keeps Firestore running. It does not simulate loss of the database or replace
the separate checkpoint recovery test. The fallback is a separate listener on
the same code revision with the optimization disabled, not an infrastructure
rollback.

## Reproduction

Use an empty, single-project Firestore emulator on loopback port 18169 with the
sandbox deny rules. Leave 15169 and 15170 free. Provide the functions dependencies
and Playwright through NODE_PATH and local Chrome through STAGE_CHROME. No emulator
export or saved preview data is needed.

    $env:GCLOUD_PROJECT = 'demo-isr-sandbox'
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:18169'
    python -B scripts/stage3/seed_population.py --cohort --backup 'A:/ISR/mvp/dbbackup/d1-20261114-123138'
    if ($?) { node scripts/stage3/cohort.js }

Start each acceptance measurement from a clean seed. Stop only the disposable
emulator. Run both project test suites independently without emulator variables.

## Status log

2026-12-28. PR182 merged. Stage 3C offline. Node passed 495 with seven skipped. Python passed 439 with four skipped.
The desktop/mobile journey and account checks passed after the startup fix.
No provider calls, normal-mode access, activation or Values scheduler changes.
Next prepare the [3D decision packet](D2-external-testing-readiness.md) and
explicitly separate proposed controls from approvals.
