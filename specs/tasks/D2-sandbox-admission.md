# Bilim Stage 3J | Size-aware Join and complete workload accounting

Follow the [3I findings](D2-sandbox-mixed.md) on disposable demo emulators
only. Compare both publication orders with six accounts. Size Join using
the trusted round, recheck it before work, retain the large allowance for
unknown size and test concurrent changes. Count policy rechecks, early
refusals and sign-out without blocking exit at exhaustion. Restore a valid
session without a roster scan. Compare independently observed and ledger
counts. Keep infrastructure, normal mode, previews and Values untouched.

## Results

| Measured workload | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| Stage 3I, Bilim Join before Andim, forced directory | 37,642 | 6,436 | 38 |
| Stage 3J, Andim published before Bilim Join | 28,524 | 6,466 | 38 |
| Stage 3J, Bilim Join before Andim publication | 28,524 | 6,466 | 38 |
| Remaining against ordinary threshold after either run | 11,276 | 9,334 | 15,762 |
| Projected one-hour scenario | 33,000 | 7,030 | 38 |

The two orders each published 4,994 Andim members and two Bilim publics
of 243. One Bilim public grew to 244. The concurrent Join phase used 760
reads and 256 writes combined. The stale request received 429. A Join
after support returned 403 with the same round contents. An outsider on
the larger Andim round received 429 with its update time unchanged.

Before Bilim Join the ledger held **25,408** reads in the Andim-first
order and **20,201** in the reverse order. Each Bilim request reserved
1,235 reads and 445 writes. At 25,408 reads the previous fixed allowance
would still have blocked it. For 4,994 members, Join needs 15,488 reads
and 5,196 writes up front. After this combined run a large Join still
cannot be admitted. One warm Check or Create can individually fit.

The SDK count matched the ledger for both runs. The earlier gap of 52
reads and seven writes disappeared. Net usage fell by 9,118 reads
(24.2%) and increased by 30 writes. In particular, the fallback session
phase fell from 9,181 reads to 19. The remaining differences include
accounting overhead, round validation and the additional race. Chrome
restored the original dashboard and Profile with zero external requests.
The later edit and its single receipt survived the primary restart.

The projection uses the same Stage 3I formula. Add 39 six-person waits
and four renewal cycles to the completed trace, leaving 6,800 reads
against ordinary capacity. A forced cold fallback, higher activity or
a large-public Join changes that result. A real hour of continuous use
across the original 30-minute watch grant remains unverified. Keep
external activation on hold and check grant renewal, revocation and
visible refresh across that boundary next.

## Scope and controls

These changes apply to policy-backed emulator workers only. The integrated
account picker already restores a valid lease before requesting the full
directory. The earlier rehearsal forced a second cold directory load despite
that successful restore. The default exercise now follows the return path.
The optional cold-directory control remains available. A fresh picker still
requires the roster. No shared cache or new service is needed.

[Join planning](../../scripts/stage3/join-budget.js) reads the server round
in the same transaction as budget admission. An independent public of N
members gets a working allowance of 3N + 500 reads and N + 200 writes,
capped at the former 15,500 and 5,200. This keeps three member passes and
the former margin at 5,000. A new request also needs six reads for
identity, session, view, round inspection and the two ledger transactions,
plus two ledger writes. Keep the full working allowance for a missing or
unrecognized round. The size is never taken from a submitted count.

The business transaction checks the original document update time,
revision and member count before the membership scan. Existing checks on
membership, weights, rights, support and lease still apply. The measured
race pauses one request after reservation, allows a competing request
for the same person to commit, then resumes the stale request. It must
be refused and the round must grow by exactly one. A fresh request is
necessary after a concurrent change. No automatic repeat of the mutation.

Separate accounting transactions record policy rechecks, early permission
denials, fallback refusals and sign-outs, including their own read and
write. Refused reservations also include attempted lookup costs. Count
completed operations even if they exceed the ceiling and close admission.
A missing ledger must not prevent sign-out. Failed ledger operations and
unobserved SDK transport retries can still prevent perfect accounting.
Real billing remains unverified.

## Measured phases

After sorting by phase, all 30 checkpoints (including the final zero
delta) matched across orders. The table follows the Bilim-first order.

| Phase | Reads | Writes | Deletes | Reads outside ledger | Writes outside ledger |
| --- | ---: | ---: | ---: | ---: | ---: |
| Six sign-ins | 18 | 18 | 0 | 0 | 0 |
| Cold roster | 9,153 | 2 | 0 | 0 | 0 |
| Six directories | 66 | 12 | 0 | 0 | 0 |
| Adoption race and stale leases | 142 | 40 | 2 | 0 | 0 |
| Six dashboards | 871 | 30 | 0 | 0 | 0 |
| Second device and revocation | 42 | 11 | 0 | 0 | 0 |
| Six imported discussion views | 192 | 42 | 0 | 0 | 0 |
| Six quiet waits | 108 | 12 | 0 | 0 | 0 |
| Six renewals | 66 | 24 | 0 | 0 | 0 |
| Follow-up and invalid submissions | 93 | 10 | 0 | 0 | 0 |
| Six tabs, disconnect, message and reconnect | 386 | 69 | 0 | 0 | 0 |
| Focus and six content refreshes | 438 | 56 | 0 | 0 | 0 |
| Replay, reply, reaction and refresh | 151 | 19 | 0 | 0 | 0 |
| Proposal, support, ballots and result | 860 | 92 | 8 | 0 | 0 |
| Task lifecycle and independent review | 541 | 68 | 8 | 0 | 0 |
| Profile edits, moderation and export | 629 | 46 | 0 | 0 | 0 |
| Bilim and Andim checks | 5,675 | 6 | 0 | 0 | 0 |
| Bilim publication, stale denial and replay | 674 | 259 | 0 | 0 | 0 |
| Join preparation | 96 | 22 | 6 | 0 | 0 |
| Bilim Join | 760 | 256 | 0 | 0 | 0 |
| Support and closed Join | 293 | 13 | 0 | 0 | 0 |
| Andim publication | 5,207 | 5,006 | 0 | 0 | 0 |
| Late Join reservation refusal | 28 | 7 | 2 | 0 | 0 |
| Additional Bilim check and publication | 921 | 258 | 0 | 0 | 0 |
| Fallback session without directory | 19 | 6 | 0 | 0 | 0 |
| Fallback dashboard and Chrome | 425 | 15 | 0 | 0 | 0 |
| Fallback edit, restart and replay | 479 | 24 | 0 | 0 | 0 |
| Expiry sweep | 6 | 2 | 0 | 0 | 0 |
| Refusals, recovery, release and exit | 185 | 41 | 12 | 0 | 0 |
| **Total** | 28,524 | 6,466 | 38 | 0 | 0 |

## Reproduction

Use [the Stage 3I disposable setup](D2-sandbox-mixed.md#reproduction) with
the existing deny rules and pinned backup. Seed and verify an empty instance
for **each** order. Run one command per instance and stop it afterwards.

    node scripts/stage3/cohort.js --mixed --andim-first
    node scripts/stage3/cohort.js --mixed

Each command checks both drafts and publishes Bilim. The first publishes
Andim before Bilim Join. The second publishes Andim after Bilim Join and
the support cutoff. Use `--cold-directory` only to repeat the older forced
directory scan. Two loopback servers in one process exercise six synthetic
accounts. The budget clock stays within one synthetic Pacific day so a
midnight boundary cannot increase capacity. The 90-second waits and
authorization expiry still use real elapsed time.

Each fresh import verifies the 24,953-document source and reads back the
15,803 non-provider documents including all 9,150 profiles. Setup, policy
fixtures and test assertions use a separate client. Count the participant
SDK operations, including failed requests and ledger operations. The
[probe definition](D2-sandbox-mixed.md#method) and its billing limitations
still apply. The emulator budget remains 39,800 ordinary reads and 15,800
ordinary writes and deletes each plus 200 per category for recovery.

[Stage 3K](D2-sandbox-continuity.md) follows up on the original lease boundary with accelerated clocks in Chrome.

## Status log

2026-12-30. PR191 merged at `5a9e62a`. Both six-person orders passed.
The second run also included additional accounting hooks for denied
policies and invalid views and a correction to the displayed maximum
Join allowance. Node passed 518 tests with seven skipped. Python passed
443 with four skipped. Both trial instances were stopped. No provider
calls, live access or changes to the persistent preview or scheduled task.
