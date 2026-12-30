# Bilim Stage 3N | External testing decision after PR195

**Continue supervised local testing. Keep external access closed.** The
workflow works with synthetic identities. A tester cannot yet sign in
through a verified external service, and the offline package does not
carry the controls used to measure the six-person trial. No action is
required from the owner to continue offline.

## Approved review

Review the merged application, account package, earlier rehearsals and
operating proposal. Reconcile costs and participant feasibility. Record
the minimum acceptance checks before any future activation. No change
to application behavior, deployed services, rules, databases, local
previews, normal mode or Values automation. The [3D decision](D2-sandbox-decision.md)
and [proposed controls](D2-sandbox-trial-controls.md) remain historical
evidence and proposals. This review supersedes their readiness assessment.

## What the local evidence establishes

| Area | Evidence | Remaining gap |
| --- | --- | --- |
| Original interface | [Cohort](D2-sandbox-cohort.md) exercised adoption, messages, replies, reactions, edits, proposal, vote, task, independent review, moderation, export and fallback. [3J](D2-sandbox-admission.md) checked both publication orders and the returning dashboard. | Six HTTP identities plus selected Chrome flows. No simultaneous six-person usability study. The installed visitor preview has a different authority. |
| Matching | [3E](D2-andim-publication.md) preserved all 4,994 members and evidence. Create used 4,094,865 bytes with 66,671 bytes left under the application guard. A funded Join reached 4,995. | This resolves the old size failure for that case only. The mixed day's late Andim Join still fails admission. Use smaller Bilim issues for guided work. Offline MR1 features do not validate provider output. |
| Governance | [Trial rounds](../../functions/sandbox/rounds.js) bind a login to one profile per round on first committed support or ballot. [Review](../../functions/sandbox/contribution.js) checks the completion account and performer profile. Previously frozen outcomes survive later edits. | Both extra protections depend on trial mode. Keep the 30% thresholds, voting-support Join cutoff and membership checks. Arrange a separate eligible reviewer or leave assessment pending. |
| Shared state | [3F](D2-sandbox-workers.md) and [3G](D2-sandbox-shared.md) exercised reservation races, interrupted transactions, replay, access changes, watches, confirmations, logout and restart across two processes. | Those tests used small fixtures. The full mixed workload used two listeners in one process. Repeat with separate cold workers, real lifecycle limits and a shared daily key. |
| Notifications | [3K](D2-sandbox-continuity.md), [3L](D2-sandbox-reconnect.md) and [3M](D2-sandbox-pause.md) covered lease renewal, lost responses, explicit Resume, throttling, revoked access and missed posts. | Simulated visibility and sleep. No physical device or continuous hour at proposed login lifetime. A paused page requires user action. HTTP 429 alone does not say whether a slot, minute or daily limit is responsible. |
| Correction and recovery | Renamed accounts, redacted export, stale corrections, replay and application fallback were exercised. | Hiding a post leaves restricted copies. An application rollback does not recover lost data or prove that withdrawn material stays removed after restore. |

## Which rounds can a small group finish?

**Use fresh sandbox round #53 first.** Profiles #4186 and #3976 together
hold 36.78% of the ISR pool. If both are available, two distinct people
can vote and support finishing without borrowing another profile or
changing a weight. Check the live state of the disposable copy first.
Alternatives are #46 with #591 and #4192 (34.84%) and #18 with #1271 and
#513 (31.48%). These are synthetic profile IDs. Keep the historical votes,
deadlines and outcomes untouched. Test discussion and issue creation on
a separate chat or follow-up since these rounds already start in voting.

| Minimum distinct participating profiles | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Fresh imported voting rounds | 0 | 7 | 37 | 18 | 8 | 5 | 1 |

The two-person ceiling is **7 of 76**, and six people could reach **75 of
76** with a suitable selection for each round. Round #186 needs seven.
These are best cases, not expected turnout. Different rounds may require
different people. Merely having six visitors online does not qualify them.
The [3C boundary exercise](D2-sandbox-cohort.md) used controlled weights.

Reproduction on the pinned backup, offline and in memory only:

1. Call [seed_population.prepare](../../scripts/stage3/seed_population.py)
   with cohort enabled. Verify the 24,953-document manifest. Reconstruct
   194 weight maps from 3,295 unique positive memberships following
   [seed_sandbox_rounds](../../scripts/seed_sandbox_rounds.js). Check each
   of the 76 in-process issues has two options and its map equals both
   issue and discussion scores.
2. In each empty round sort members by decreasing weight. For each prefix
   assign option zero and finish support to those IDs in memory. Run
   [votingOutcome and managementOutcome](../../functions/lifecycle.js)
   with the full original pool, voting phase and two options. Count the
   first prefix yielding both todo and finish_voting. No smaller set can
   carry more weight. The same-option control isolates capacity from ties.
   This is an arithmetic feasibility test. It does not exercise task
   assignment, actual availability or reviewer eligibility.

## Security and packaging findings

The [account build](../../scripts/stage3/build.js) at e9d05d8 produced
25 client routes (6,916,116 bytes), 48 server files and 35 authorized
business commands. The server manifest contained **zero Stage 3 files**.
The build walks dependencies starting at the Stage 2 account module.
[accountServer](../../scripts/stage2/account.js) accepts only a disposable
demo target and calls [service](../../scripts/stage2/service.js) without
the optional runtime. The exercises inject [cohort-runtime](../../scripts/stage3/cohort-runtime.js)
separately. Packaging the current output as-is would omit shared sessions,
the tested cost controls, roster projection and trial-specific restrictions.
The existing loopback guards are correct and must stay in place.

| Required before invitations | Offline evidence and missing verification |
| --- | --- |
| Separate trust boundary | Current service uses an exact HTTP loopback host, JSON POST, origin check, opaque frame, no-store and a route list. Static assets are served before identification. Define a separate HTTPS entry point with a minimal public sign-in shell, protected work assets, strict origin and frame messaging. Reject wrong or missing project, database, issuer, service identity, generation, runtime and emulator flags before constructing external clients. No general project override. |
| Real identity | The adapter uses injected assertions. Invitation enforcement is optional in the generic helper. Require explicit invitation, enabled account, policy epoch and separate owner/reviewer checks. Implement the [login contract](D2-sandbox-trial-controls.md#authentication-and-application-boundary) including recent Google login, one-use CSRF, revocation, secure host-only cookie and verified logout. No name-based grants, local role switch or test credentials. |
| Expiry and continuity | The proposed session lasts 15 minutes, adoption 30 minutes. [Mixed fixture](../../scripts/stage3/cohort.js) uses a one-hour identity, [continuity](../../scripts/stage3/continuity.js) two hours. Test repeat authentication with the same authorized UID and a new view, no reuse of old grants, no mutation replay and no lease extension after expiry. Measure the extra operations. |
| Access and accounting | Use a mandatory shared runtime and stable daily ledger across deployments. The exercise keys its ledger by run ID and Pacific day. Require trusted project/database/day, closed startup on missing policy or budget, independent ingress limits, bounded query pages and transaction rechecks. Prove that a rollback cannot open a second budget. Keep exit possible at exhaustion. |
| Data rights | Separate operator, reviewer, visitor and deployment rights. Test refusal for every role and an unknown UID. Deny direct client access. Restrict server paths and fields independently, including read-only seed and operator-only grants. Verify redaction across responses, logs, exports and restored copies. Do not expose the real visitor's name to other participants. |

## Firestore workload and costs

Recomputed the 29 numeric phase rows in [3J](D2-sandbox-admission.md#measured-phases)
and compared them with the [mixed model](../../scripts/stage3/mixed.js).
Both orders previously matched the SDK probe. This review did not rerun
the six-person trace on PR195. The original run included one set of six
quiet waits and one set of renewals. Ordinary limits are 39,800 reads,
15,800 writes and 15,800 deletes per Pacific day. The 200 reserved in each
category is inside 40,000 / 16,000 / 16,000.

| Six accounts on a clean participation day | Reads | Writes | Deletes | Ordinary reads left |
| --- | ---: | ---: | ---: | ---: |
| Recorded mixed trace, either order | 28,524 | 6,466 | 38 | 11,276 |
| Projected hour, one active tab each | 33,000 | 7,030 | 38 | 6,800 |
| Same plus another cold roster scan | 42,153 | 7,032 | 38 | 2,353 over |
| Projected hour, two active tabs each | 37,320 | 7,510 | 38 | 2,480 |
| Projected hour, three active tabs each | 41,640 | 7,990 | 38 | 1,840 over |

These are demand scenarios before refusal. For T tabs per account add
(40T − 1) × (108 reads, 12 writes) and 4 × (66 reads, 24 writes) to the
trace. Extra tabs add only quiet waits here. They would also need startup,
renewals, refreshes and sometimes reauthentication. No allowance for
additional cold loads, failed SDK operations, index reads, real identity
traffic, compute or network charges is implicit. Eighteen concurrent waits
also exceed the proposed 16 request slots before anyone tries to post.
Keep one active tab per person for the first trial and reserve capacity
for ordinary requests and sign-out separately. Enforce admission on the
service side before load testing. The 90-second watch timeout does not
guarantee availability.

The gate reserves before work. A 4,994-member Join needs 15,488 reads
and 5,196 writes up front. Even the short mixed run leaves too few reads.
Schedule it separately and verify current headroom. A single extra cold
scan costs 9,153 reads in the trace. Two full mixed windows on one
Pacific day would also exceed the read budget. Plan separate days.

### Storage and money

* Recomputed 216,580,057 bytes before indexes for the pinned source,
  including 185,768,478 bytes of user vectors. The mixed rehearsal omitted
  those 9,150 vector documents. Its 15,803 records included every profile.
  Do not confuse this with a verified complete external seed.
* Retain the proposed complete baseline of 24,953 documents plus 76 fresh
  rounds. With traffic closed, plan 15,000 then 10,029 create-only writes
  across two Pacific days. Budget journals, read-back, operator metadata
  and generation publication separately. More closed days may be needed.
  Verify every path and typed value. Keep normal data and local visitor
  edits out. Require measured total storage below 0.8 GiB and projected
  Firestore outbound below 8 GiB/month. Verify indexes and actual query
  plans privately before inviting anyone.
* The [3D illustrative month](D2-sandbox-decision.md#illustrative-month-in-usd)
  assumed four supervised windows, 30 active instance-hours, two images,
  2 GiB internet transfer and backups. Its estimates were **$0.40** with
  credits or **$3.62** without compute and registry credits. Both assumed
  Firestore operations within allowances. These are historical project
  assumptions, not current quotes or caps. No billing or live usage check
  occurred. Validate region, pricing, shared credits, backup, logging,
  abuse and egress exposure before any spending decision. An application
  ledger cannot cap the bill. If zero new spend is mandatory, stay local.

## Recommended order

1. **Stage 3O, offline package acceptance.** Build a separate sandbox
   candidate with synthetic authentication and mandatory worker controls.
   Never copy the test harness, IPC hooks or credentials into a deliverable.
   Run the artifact from its manifest without source-tree imports. Require
   startup refusal for missing or conflicting bindings, deny local entry
   and unknown accounts, and retest the 35 commands. Two processes must
   share grants, quota and round ownership through a restart. Prove a
   15-minute expiry and return, the #53 vote, task and independent review
   in the original interface. Record whether those profiles qualify for
   the chosen tasks. Keep infrastructure closed.
2. **Offline privacy and recovery.** Rehearse the [removal and restore
   procedure](D2-sandbox-trial-controls.md#window-incident-and-recovery-drills)
   with namesakes, a renamed account, replies, an edit by a later holder,
   a frozen result and a missing later receipt. Verify a second purge on a
   restored copy, expired child grants, logout markers and no reactivation.
   A missing later record must keep the copy closed. [3H cleanup](D2-sandbox-session-cost.md#expiry-rehearsal)
   is bounded and internal. Define its operator schedule and verify coverage.
3. **Offline capacity and participant rehearsal.** Repeat the full roster
   and two-worker scenario with one active tab each, a second cold worker,
   interrupted requests, quota refusal, expiry and a measured hour.
   Test preserved drafts and actionable retry guidance. Verify rollback to
   a compatible package using the same data. Record which checks still
   require devices or a private external environment.
4. **Only after separate approval**, use the [configuration proposal](D2-sandbox-trial-controls.md#configuration-delta).
   The candidate is a dedicated sandbox project with its own standard
   default Firestore database, deny-all client rules, reviewed indexes,
   Google-only Auth, regional image repository and one same-origin private
   Cloud Run service. Proposed Iowa location, 1 vCPU, 2 GiB, 0–1 instances,
   16 concurrent requests and 180-second timeout remain unapproved.
   Provide the exact identity, region, billing, restricted ingress route,
   IAM and backup changes first. A private network endpoint alone does
   not give a remote tester access. Never expose the workstation or proxy
   it as an external fallback.
5. Before any invitations, approve the exact consent notice, operator and
   backup contact, incident closure, deletion and retention terms, trial
   voting and review policy, and cost tolerance. Separate approvals cover
   provisioning, authentication, deployment, loading, the two-account
   access path and later supervised windows for up to six including the
   owner. Verify denied direct database access, rollback and revocation in
   the private target first. Full public Google access is outside this trial.

## Status log

2026-12-30. PR195 merged at e9d05d8. Read-only offline review, temporary
account build, pinned-archive verification and voting capacity calculation
completed. Node passed 528 with seven skipped and Python passed 443 with
four skipped. The Windows Values task was disabled. No provider, database,
infrastructure, permissions or preview changes.
