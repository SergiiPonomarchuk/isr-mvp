# Bilim Stage 3D | External test decision

See [Stage 3E](D2-andim-publication.md) for the latest large-public results. The measurements below describe the earlier build.

**Keep Bilim local.** Supervised local testing can continue. Hold external
sign-in, infrastructure, billing, data load, deployment and invitations.
Merging this packet does not authorize any of them. No operator action is
needed now. See the [configuration diff, notice and operator procedures](D2-sandbox-trial-controls.md).

## Decision after PR184

| Check | Evidence and release impact |
| --- | --- |
| Identity | The [account matrix](D2-offline-account-access.md#command-matrix) covers 35 commands. The rebuilt package has 48 server files and 25 client routes totaling 6,912,905 client bytes. Real Google authentication and two-account revocation are still untested. |
| Corrected population | All 9,150 people matched across the direct and optimized directories. Both scoring paths gave identical Check and Create calculations. The larger Andim publication now exceeds the sandbox byte limit. |
| Concurrency | The [cohort](D2-sandbox-cohort.md) uses two listeners in one process and one emulator. A shared in-process queue serializes ledger transactions. This cannot establish safety across workers or during a mid-request revocation. |
| Recovery and privacy | Application fallback, targeted correction and identifying a renamed account were exercised with synthetic identities. Hidden posts can retain private receipts. Data loss, deletion from restored copies and retention expiry still need a drill. |
| Cost | A strict zero-cost requirement means staying local. A billed service can incur additional charges before any application check. No exposure has been accepted. |

### Why a previously successful public now fails

I repeated the library issues with the same 9,150 people, location anchors,
scoring date (2026-12-28) and issue terms. The [population comparison](../../scripts/stage3/population.js)
checks member selection, evidence, reviewed Contribution and weights for the
direct and cached paths.

| Issue | Previous direct + indirect | Corrected direct + indirect | Publication |
| --- | ---: | ---: | --- |
| Bilim | 41 + 168 = 209 | 41 + 202 = 243 | 244 after Join |
| Andim | 1,013 + 3,572 = 4,585 | 1,013 + 3,981 = 4,994 | Refused before commit |

The isolation check ran the PR183 engine with the original profile rows,
then the same engine with corrected relation labels, then PR184 on the
corrected rows. Both input digests matched their pinned fixtures. All 34
additional Bilim members and 409 additional Andim members were relatives.
Their social addition was zero. The [cohort rule](../../functions/multi-reference.js)
admits an eligible relative even when the tie adds no relevance. No one was
removed. The label change alone left existing R scores unchanged but
renormalization changed preliminary ISR scores for 206 and 4,466 existing
members respectively.

Removing status markers from the local occupation features then changed
13 and 326 R scores respectively, with no further membership change. The
preliminary ISR scores changed for 89 and 1,476 members. These comparisons
precede reviewed Contribution. Historical votes and stored provider embeddings
are independent of this local feature calculation.

The [publication guard](../../scripts/stage2/mr1-matching.js) reserves 32 KiB
within 4 MiB. The measured Andim plan was **4,241,676 bytes**, exceeding the
4,161,536-byte threshold by **80,140 bytes** even before the integrated Create
adds its registry, receipt, brief and draft changes. More write quota cannot
fix this. Do not trim members, remove zero ties, raise the safety limit or
publish a partial public.

### Offline work recommended next

1. **Restore the complete Andim workflow first.** Measure the largest fields
   and repeated data across the full Create and Join payloads. Try a lossless,
   versioned compact representation of membership evidence. Require identical
   member IDs, R/E/C, weights, order, zero ties, evidence and reviews after
   decoding. Verify old and new readers, replay, rollback and the voting cutoff.
   Require the 4,994-member Create and an outsider Join to fit with headroom.
   If they cannot, bring a proposal for atomic visibility back for review.
2. Rehearse two independent OS processes with a common disposable emulator.
   Race two requests for the last affordable reservation. Stop the winner
   after reservation and again after commit. Require one admission, one receipt,
   the same reply on retry and no forgotten liability. Exercise Pacific midnight,
   partial failure, exhausted recovery capacity and a missing ledger.
3. Revoke review rights before transaction commit. Verify that a committed
   revocation blocks every later commit and sensitive response. Test stale tabs,
   watches, shared confirmations, a restart and sign-out during quota closure.
4. Bound query pages, retries and watches before admission. Size Join from
   trusted, revision-checked membership. Include ledger operations and a
   recovery reserve. Reject excess work before mutation, retain the unsent
   draft and give a retry time.
5. Run the [purge and recovery drill](D2-sandbox-trial-controls.md#window-incident-and-recovery-drills)
   with namesakes, a rename, a frozen vote and a later edit. Verify no private
   labels reach participant responses or redacted exports.

Repeat on a clean roster with two workers and record measured limits before
seeking any infrastructure decision. Keep the local role-switch exercise as
a regression test. Preserve the original UI, Bilim image, off-map Andim, MR1
eligibility, 30% voting rule, Join cutoff and frozen results.

## Proposed decisions reserved for the owner

| Choice | Recommendation for a first external trial |
| --- | --- |
| Audience | Four supervised windows in one month. At most five invited testers and the owner. First check just two distinct consenting adults within the six. General Google participation remains a later goal. |
| Voting | Bind an account to one participating profile per round at first committed support or ballot. Profile release must not transfer the vote. |
| Review | Require a reviewer distinct from the completion account and performer profile. Preserve membership checks. Give no extra vote and leave review pending when nobody qualifies. |
| Operations | Name the owner as incident lead, designate a backup operator and assign review separately. Schedule supervised Bilim issues first. Keep large Andim exercises on separate days. |
| Privacy | Approve the notice, exact operator contact, region, retention, deletion and backup handling before registering real users. No reuse for research without a separate decision. |
| Costs | Accept variable charges and US regional storage explicitly or stay local. Reprice a European location before any alternative decision. |

## Hosting comparison

| Option | Cost and operation | Recommendation |
| --- | --- | --- |
| Existing isolated workstation | No new cloud charges. Operator starts a supervised session. No proof of real remote sign-in. | Use now. Never expose emulators or tunnels. |
| Dedicated Cloud Run, Firestore and Firebase Auth | One origin for the integrated UI and API, scale to zero, digest rollback. Requires billing and a reviewed external adapter. | Preferred candidate if separately approved. |
| Firebase Hosting and Functions | Extra hosting and rewrite boundary. The existing deployment tree serves a different interface. Functions [require billing](https://firebase.google.com/docs/functions/get-started). | Defer. No demonstrated saving or equivalent integrated package. |
| Independently operated HTTPS host | No qualified host or quote. The operator would own patching, TLS, uptime and recovery. Database and transfer charges could still apply. | Reconsider only with a named operator and a comparable quote. |

## Operational envelope

The full source projection measured 216,580,057 bytes (206.55 MiB) before
indexes, including 177.16 MiB of profile vectors. Require measured storage
including indexes, rounds and new activity below 0.8 GiB and projected
monthly Firestore egress below 8 GiB before opening. The trial budget is
for an independent project. The existing project's balances do not transfer.

| Pacific day | Admission rule |
| --- | --- |
| Seed day 1 | Close access. At most 15,000 create-only writes. Journal immutable IDs and digests. Allow for verification, metadata and existing usage. |
| Seed day 2 | Reconcile day 1. Up to 9,953 further seed creates plus 76 fresh rounds. Verify all 25,029 by path and typed content. Publish the population pointer last. Move excess verification to another closed day. |
| Trial day | Use 40,000 reads, 16,000 writes and 16,000 deletes as ceilings. Reserve another 200 of each within those limits for recovery. Require one ledger per trusted project, database and Pacific day across all revisions. |
| Cleanup or recovery | Close participation, check headroom before every page and stop on uncertainty. Deleting the initial records alone needs at least two days at 16,000 deletes a day. |

### Measured on the corrected seed

Two disposable runs followed the [comparison](D2-population-comparison.md#reproduce-offline)
and [cohort](D2-sandbox-cohort.md#reproduction) procedures. The comparison
created and read back 9,344 documents. The cohort verified the full 24,953-record
projection and created and read back the 15,803 needed for history and local
scoring. Neither imported the current preview's visitor accounts or edits.

| Exercise | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| Direct, one Bilim publication and one Andim refusal | 57,803 | 510 | 4 |
| Projected path, same work, normalized title scans | 21,208 | 510 | 4 |
| Six accounts before fallback | 25,414 | 1,102 | 24 |
| Same exercise including restart, fallback and closure | 35,400 | 1,163 | 36 |
| Remaining to the operational ceiling | 4,600 | 14,837 | 15,964 |

The projected pass read 21,212 documents including the cold scan. One extra
Bilim title on each of four queries accounts for the four reads removed for
comparison. The projected path saved 36,595 comparable reads (63.3%).

These are separate exercises. The cohort rows are cumulative. The application
meter excludes seed preparation, independent assertion reads, external
authentication, indexes and network costs. The remaining ordinary read
allowance is 4,400 after the recovery reserve. Another 9,150-person cold
scan cannot fit. The old 3C total included a successful large publication.
The new results cannot establish capacity for a successful Andim round.

The corrected directory response was 870,007 bytes. The age and gender,
teacher, and three radius filters returned 1,515, 315, 0, 7,349 and 9,150.
The six-account run published two Bilim proposals and checked the Andim
refusal. The draft stayed unpublished. No issue, discussion, issue vector,
public, membership, round, Contribution snapshot, brief, title registry
entry or creation receipt was created for it. No Andim Join was possible.
The original browser dashboard restored with no external requests, later
edits survived restart, the first vote remained frozen, and the closed gate
refused a new edit without writing a receipt.

**Ordering matters.** The earlier 4,700-write estimate could not cover
4,994 member rows. The [offline ledger](../../scripts/stage3/cohort-runtime.js)
now reserves 5,200 writes for Create or Join, 5,500 reads for Check or Create
and 15,500 reads for Join. These are exercise estimates, not guaranteed bounds.
A second Bilim proposal before Join left 24,401 reads used. Adding 15,500
and two ledger reads would reach 39,903, above the ordinary ceiling of 39,800.
The gate correctly returned 429 even for the small public. Scheduling Join
earlier allowed both proposals and the Join. The daily limits did not change.
A deployed service cannot depend on visitors following this precise order.

## Illustrative month in USD

No external service was activated. These estimates use Iowa list rates,
before tax, for the [proposed settings](D2-sandbox-trial-controls.md).
Recheck prices, account-wide credits, region, image sizes and retention
before a decision.

| Component | Calculation | Credits available | Without compute or registry credits |
| --- | --- | ---: | ---: |
| [Cloud Run](https://cloud.google.com/run/pricing) | 30 active instance-hours including startup and watches. 108,000 vCPU-s × $0.000024 + 216,000 GiB-s × $0.0000025 + 100,000 requests at $0.40 per million. | $0 | $3.172 |
| [Registry](https://cloud.google.com/artifact-registry/pricing) | 1 GiB-month for two images at $0.10 per GiB-month, with 0.5 GiB-month potentially free. | $0.05 | $0.10 |
| [Internet transfer](https://cloud.google.com/vpc/network-pricing) | 2 GiB to Europe at $0.12 before any transfer credit. | $0.24 | $0.24 |
| [Firestore](https://cloud.google.com/firestore/pricing) and [Google sign-in](https://firebase.google.com/pricing) | Eligible default database inside free allowances. Six accounts without SMS. | $0 | $0 |
| [Backup storage](https://cloud.google.com/firestore/pricing) | Seven daily snapshots averaging 0.5 GiB each at about $0.03 per GiB-month. | $0.105 | $0.105 |
| **Modeled month** | Includes backup storage. | **$0.40** | **$3.62** |

A 0.5 GiB restore adds about $0.10 plus temporary database storage, verification
and cleanup. Excludes excess operations, abuse, additional logging, image
scanning, builds and taxes. The [earlier estimate](D2-external-sandbox-proposal.md)
excluded backups. At 720 active hours the same CPU and memory allocation alone
would cost about $69.95 after free credits.

Propose alerts at $1, $3 and $5. Reconcile usage at $1, suspend new work at $3
and keep access closed at $5 pending a new decision. Close earlier for spikes,
an unknown balance or absent supervision. [Alerts](https://cloud.google.com/billing/docs/how-to/budgets)
can arrive late and [instance limits](https://docs.cloud.google.com/run/docs/configuring/max-instances-limits)
can be exceeded temporarily. None of these amounts is a hard cap.

## Status log

2026-12-29. PR184 merged at `8742b3c`. Stage 3D remains **no-go for external
testing**. The six-account run also passed concurrent adoption, stale access
refusal, 29% and 30% transitions, independent review, owner-only correction,
duplicate delivery, Join cutoff, fallback and logout. The local role-switch
regression remains available. The two-listener exercise still uses one process.

Windows checks passed 498 Node tests with seven skipped. Python ran 447 with
four skipped. The five focused cohort tests passed including the updated
reservation boundary. The proposed JSON examples parsed. All 14 overrides
are distinct and the deny policy matches the sandbox rules. The
[configuration and operator procedures](D2-sandbox-trial-controls.md)
remain proposals. No real account, cloud environment, billing, IAM, rules,
deployment, model call, invitation or normal-mode change. Values automation
remained disabled.
