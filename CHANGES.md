## 2027-01-02 - Full sandbox hour with dashboard and watch improvements

[Stage 3AK](specs/tasks/D2-sandbox-refresh-hour.md) measured 29,667
reads, 7,603 writes and 121 deletes on two PR218 workers. This left
10,133 ordinary reads after the reserve. Accounted for denials
separately and verified that pending watches recover after reopening.
Updated the [handoff](specs/HANDOFF.md). No external activation.

## 2027-01-02 - Dashboard and notification read costs

[Stage 3AJ](specs/tasks/D2-sandbox-refresh-reads.md) grouped optional
records within the dashboard transaction and combined paired watch
eligibility with final authorization. The 63 matched pairs used 16.6%
fewer reads. Five late denials required additional accounting. Both
revisions withheld every changed response. The [handoff](specs/HANDOFF.md)
retains the 3AI capacity reference and the one-hour limit.

## 2027-01-02 - Full optimized sandbox hour and Firestore headroom

[Stage 3AI](specs/tasks/D2-sandbox-optimized-hour.md) verified the
full 25,121-record restore and ran six participants on two optimized
workers. The ledger, SDK counters and 1,056 request classifications
agreed on 32,403 reads, 7,563 writes and 121 deletes. This left
7,397 ordinary reads, 3,423 more than the mixed-revision hour.
A separate withdrawal blocked the pending reply and both stale clients.
Repeated withdrawal preserved reassignment. The new test resolves
dependencies from the functions directory in CI. Updated the
[handoff](specs/HANDOFF.md). No activation or changes to either preview.

## 2027-01-02 - Sandbox read reduction and durable recovery

[Stage 3AH](specs/tasks/D2-sandbox-read-recovery.md) saved 479 reads on
42 matching command pairs while retaining final authorization and quota
controls. Restored the closed synthetic generation with an independently
verified Windows-protected journal and withdrawal register. A missing
page, stale decision or partial restore blocks admission. Both the initial
and post-capture withdrawals survived fresh-process recovery. The
[handoff](specs/HANDOFF.md) keeps the last full-hour measurement as the
capacity reference. No external activation.

## 2027-01-02 - Full six-person sandbox hour and closed recovery

[Stage 3AG](specs/tasks/D2-sandbox-revision-hour.md) passed after the
contention fix. Workers matched the shared ledger at 35,826 reads, 7,537
writes and 121 deletes. Restored and verified the 25,121-record baseline
twice, including the original 9,150 profiles and historical vectors.
Replayed 277 retained journal entries after a targeted withdrawal.
Verified later edits, 243 new weights and frozen voting results.
The [handoff](specs/HANDOFF.md) records remaining read headroom and
external access restrictions. No infrastructure was activated.

## 2027-01-01 - Sandbox ledger contention during Stage 3AG

[Stage 3AG](specs/tasks/D2-sandbox-revision-hour.md) exposed a refused
discussion refresh during simultaneous activity across revisions. Allow
a bounded longer backoff for stale ledger preconditions. The regression
forces 13 conflicts and verifies all 28 reads for a two-read edit. Business
commands and uncertain commits are never retried by this loop.
See the [handoff](specs/HANDOFF.md) for the remaining closed rehearsal.

## 2027-01-01 - Shared sandbox sessions and ISR parity

[Stage 3AF](specs/tasks/D2-sandbox-shared-entry.md) tests paired synthetic
sessions and the original business handlers across independent processes.
Verified adoption, restart, revocation, withdrawal, quota reservations,
cleanup and all Bilim and Andim weights. Fixed an excessive session
reservation and guarded missing sandbox scoring inputs. The
[handoff](specs/HANDOFF.md) records the remaining 3AG work.

## 2027-01-01 - Authenticated entry through the original Bilim interface

[Stage 3AE](specs/tasks/D2-sandbox-authenticated-entry.md) connects the
offline identity contract to the original picker and dashboard in two
intercepted Chrome tabs. Two worker threads checked 25 asset routes and
140 command permissions. Fixed stale cookie cleanup after a grant change
and configured the offline test to find its dependencies on CI.
The [handoff](specs/HANDOFF.md) records the shared storage checks for
3AF. The local package, normal mode and infrastructure remain unchanged.

## 2027-01-01 - Bilim offline identity checks and active handoff

[Stage 3AD](specs/tasks/D2-sandbox-identity-contract.md) adds a synthetic
target and an in-memory pairing and session authority with 14 offline
tests. The existing trial package is unchanged. No real access opened.
The [active handoff](specs/HANDOFF.md) records the next stages, decision
boundaries and update window through January 5. Earlier notes remain intact.

## 2027-01-01 - Direct IAP implementation plan for Bilim

[Stage 3AC](specs/tasks/D2-sandbox-option-a-plan.md) records the approved
architecture for planning. It defines first-time account pairing,
the offline implementation sequence and acceptance tests. The companion
[control review](specs/tasks/D2-sandbox-option-a-controls.md) proposes
permissions, indexes and cost limits. No activation or implementation.

## 2027-01-01 - Bilim hosting and private access

[Stage 3AB](specs/tasks/D2-sandbox-hosting-comparison.md) recommends direct
IAP for invited Google accounts if an internet-facing login is acceptable.
It prices the alternatives and separates network privacy from application
access. No infrastructure changes.

## 2026-12-31 - Bilim pointer navigation and external readiness

[Stage 3AA](specs/tasks/D2-sandbox-external-readiness.md) preserves the
sandbox summary buttons when counts change. The Chrome rehearsal verifies
a refresh during a click after reconnect. External access stays closed
pending private routing, authenticated access and operational approvals.

## 2026-12-31 - Delayed replies after a new Bilim sign-in

[Stage 3Z](specs/tasks/D2-sandbox-late-responses.md) separates each
simulated login's cookie and tab notifications. Delayed refusal, release
and logout responses no longer interrupt a fresh draft. A disconnected
tab checks its adoption again on reconnect. Sending remains explicit.

## 2026-12-31 - Returning Bilim visitors with an open tab

[Stage 3Y](specs/tasks/D2-sandbox-return-browser.md) clears the previous
dashboard on fresh sign-in in the offline adapter and synchronizes the
new adoption across tabs. The second visitor kept the former profile.
All 24,953 original document paths and versions matched after the test.

## 2026-12-31 - Returning Bilim visitors sign in again

[Stage 3X](specs/tasks/D2-sandbox-reinvitation.md) prevents an old login
from issuing new views after re-invitation. Both workers require a new
sign-in tied to the current invitation. Operator retries preserve the
new session and lease. Former privileges stay off.

## 2026-12-31 - Bilim withdrawal releases the matching profile

[Stage 3W](specs/tasks/D2-sandbox-explicit-withdrawal.md) disables an
invitation and releases its matching profile in one operator transaction.
The picker immediately allowed adoption. Concurrent renewal and repeated
withdrawal preserved the next holder. Conflicting records require review.
Ordinary disconnection keeps the existing recovery period.

## 2026-12-31 - Bilim profile transfer and withdrawal

[Stage 3V](specs/tasks/D2-sandbox-transfer.md) exercises two independent
visitors on a disposable copy. Transfer, message attribution, stale
request denial and history checks passed. The picker confirmed a
withdrawn visitor's profile stayed locked until release or expiry.

## 2026-12-31 - Bilim sign-in through the original interface

[Stage 3U](specs/tasks/D2-sandbox-interface-access.md) runs the picker
and dashboard in two intercepted Chrome tabs. The test adapter delivers
18 protected frame assets together and verifies expiry, reauthentication,
sign-out and permission changes. The trial package remains unchanged.

## 2026-12-31 - Bilim private access rehearsal

[Stage 3T](specs/tasks/D2-sandbox-access-rehearsal.md) verifies all 140
command and role decisions, guarded assets, one-use login challenges,
revocation, lease expiry and logout under watch pressure. Two intercepted
Chrome tabs passed cookie and access checks. The test gateway stays out
of the trial package. External testing remains closed.

## 2026-12-31 - Bilim external testing review

[Stage 3S](specs/tasks/D2-sandbox-activation-review.md) verifies the
rehearsed package, accounts for 92 roster documents in the proposed
load and identifies missing access and cleanup controls. Includes the
cost scenarios and ordered approval checklist. Infrastructure stays on hold.

## 2026-12-31 - Bilim draft recovery and shared worker costs

[Stage 3R](specs/tasks/D2-sandbox-reliability.md) preserves refused drafts
through a manual retry, checks competing ledger versions and verifies a
compact 9,150-profile roster. The six-reader hour finished with 20,829
reads, 2,062 writes and 12 deletes. Both worker counts and the ledger
agreed. No lock timeouts. External access stays closed.

## 2026-12-31 - Bilim participant and capacity rehearsal

[Stage 3Q](specs/tasks/D2-sandbox-hour.md) measured 62 minutes with six
simulated participants, two workers and 9,150 profiles. The compatible
rollback preserved the vote, edit, leases and budget. The driver caught
a lost unsent draft under closed admission. The report reconciles 37,438
ledger reads with 37,271 observed SDK reads. External testing stays closed.

## 2026-12-30 - Offline Bilim withdrawal and recovery

[Stage 3P](specs/tasks/D2-sandbox-privacy.md) restores 24,953 imported
documents in isolation and checks all 76 voting origins. A missing later
receipt blocks recovery. With a complete record, a later holder's edit
survives and undo cannot restore withdrawn text. Round #53 and frozen
Contribution inputs stay intact. No external activation.

## 2026-12-30 - Offline Bilim trial package

[Stage 3O](specs/tasks/D2-sandbox-package.md) packages the original UI
with shared policy, sessions, quota, roster and trial controls. Two
isolated workers verified authentication expiry and one vote per account
on round #53. A manual task and independent review preserved its result.
No external activation.

## 2026-12-30 - Bilim external testing readiness

[Stage 3N](specs/tasks/D2-sandbox-readiness.md) keeps external access on
hold. The offline package lacks the worker controls used in rehearsals.
Seven fresh rounds can reach 30% with two suitable profiles. A second cold
roster scan exceeds the projected hour's remaining read allowance.

## 2026-12-30 - Bilim notification pause and resume

[Stage 3M](specs/tasks/D2-sandbox-pause.md) shows a pause notice after
throttling or repeated connection failures. Resume checks access before
reconnecting. Returning tabs keep private content hidden until verification.
Offline sandbox only.

## 2026-12-30 - Bilim interrupted renewals

[Stage 3L](specs/tasks/D2-sandbox-reconnect.md) checks the session after
an interrupted renewal without replaying the write. Three tabs caught up
after real account throttling. The daily reserve allowed profile release
in a disposable sandbox. External testing remains on hold.

## 2026-12-30 - Bilim discussion continuity

[Stage 3K](specs/tasks/D2-sandbox-continuity.md) fixes missed messages
after lease renewal. Chrome recovered a lost watch response and displayed
each message once. Revocation removed the private frame. Retries are
bounded and apply only to interrupted watches. No preview switch or
infrastructure activation.

## 2026-12-30 - Bilim Join and session budgets

[Stage 3J](specs/tasks/D2-sandbox-admission.md) sizes Join from the
trusted round and rejects a stale reservation before membership work.
The return visit skips the optional directory scan. Both publication
orders used 28,524 reads, 6,466 writes and 38 deletes in the disposable
sandbox. The independent counts matched the ledger.

## 2026-12-30 - Bilim six-person workload

[Stage 3I](specs/tasks/D2-sandbox-mixed.md) tests shared sessions, live
discussion, a reconnect, voting, tasks, review, matching and recovery
together. The complete reordered run used 37,642 reads, 6,436 writes and
38 deletes. Publishing Andim first left insufficient capacity to reserve
Bilim Join. The trial remains offline. The live application is unchanged.

## 2026-12-29 - Bilim session costs and cleanup

[Stage 3H](specs/tasks/D2-sandbox-session-cost.md) measures the disposable
worker rehearsal. A quiet watch now uses 18 reads and two writes over 90
seconds. The original used 23 reads and four writes over 25 seconds.
The account limit spans workers. Cleanup preserves logout markers and
active records. No local preview or infrastructure change.

## 2026-12-29 - Bilim shared sessions and notifications

[Stage 3G](specs/tasks/D2-sandbox-shared.md) verifies the local geography
update and exercises shared sessions in a disposable sandbox. Two workers
can serve the same view, honor a support confirmation and end a session
across processes. Topic changes now commit with a numeric version so an
open discussion can refresh after a worker stops. A replay keeps the same
version. The preview continues to use local sign-in.

## 2026-12-29 - Sandbox workers and profile addresses

[Stage 3F](specs/tasks/D2-sandbox-workers.md) tests two independent processes
against a disposable emulator. Missing ledgers refuse work. Interrupted
transactions retain reservations and temporary failures return 503. The
worker rehearsal rechecks roles in transactions and before releasing data.
The sandbox Profile modal now shows HOME addresses, including Andim streets,
separately from PROPERTY without exposing coordinates.

## 2026-12-29 - Large sandbox publics

[Stage 3E](specs/tasks/D2-andim-publication.md) stores the seven local evidence
values in a versioned sequence. The 4,994-member Andim fixture fits one commit.
Existing member queries, selection, scores, voting rules and limits are unchanged.
The offline rehearsal checks read-back, Join and atomic rollback.

## 2026-12-29 - Bilim external testing decision

[Stage 3D](specs/tasks/D2-sandbox-decision.md) recommends local testing only.
The corrected roster adds 34 indirect members in Bilim and 409 in Andim.
The 4,994-member publication exceeds the atomic size guard. Rehearsal checks
now cover refusal and the absence of partial data. Proposed rules, indexes,
costs and operator procedures remain documentation only.

## 2026-12-29 - Profile employment and family links

Use actual jobs across post entries in the demographic gate, search and matching. Normalize the six in-law types in seeds, imports, pack builders and readers. Preserve user history and verify t1 inputs. See [profile integrity](specs/tasks/profile-integrity.md).

## Bilim offline multi-user rehearsal

[Stage 3C](specs/tasks/D2-sandbox-cohort.md) exercises six accounts, per-draft population validation, voting and review independence, shared quota reservations and an unoptimized fallback. The trial controls are opt-in for the disposable runner only. No external activation.

## Bilim external trial preparation

[Stage 3B.2](specs/tasks/D2-population-comparison.md) verified the versioned sandbox population against 9,150 profiles. Measured 34,007 reads versus 70,594 across two issues and joins. The [infrastructure and cost proposal](specs/tasks/D2-external-sandbox-proposal.md) awaits review. No service changes.

## Bilim account and access rehearsal

[Stage 3B.1](specs/tasks/D2-offline-account-access.md) separates local visitors from synthetic account verification in the original interface. Tests cover owner and reviewer permissions, audit search, redacted export and restart. The offline Firestore comparison preserves the running population checks.

## Stage 3A external testing readiness

[Audit and proposed plan](specs/tasks/D2-external-testing-readiness.md) for the local Bilim sandbox after PR179. Identifies identity, moderator access, vote ownership, packaging, resource and recovery gates. No runtime or infrastructure changes.

## Bilim issue form

Additional context now sits below its label and matches Issue Description on wide and narrow screens. The city selector follows the same form layout.

## Bilim adoption directory and Profile details

The integrated sandbox shows six rows on desktop, counts available profiles across all matches and enables Geo at a map click. Profile now shows age and resolves synthetic relatives by name, ID and age. [Guided test](specs/tasks/D2-prototype-migration.md#guided-sandbox-test-and-adoption-improvements).

## Define Values Vectorization Protocol v1.1

[Protocol v1.1](docs/ISR_Values_Vectorization_Protocol_v1_1.md) defines self-contained, sequential assessment with a checked prompt at each handoff and a matching explanation for every evaluated number.

## Preserve paired Values pilot timeout handling

Use the shared timeout classifier so an interrupted paired pilot stops without retry.

## Resume scheduled Values generation after a timeout

Charge the timed-out domain once and hold its profile for review. Resume other profiles after 15 minutes and a fresh Free quota check.

## Clarify sandbox scoring and issue adoption

Show the saved MR1 scoring weights and explain how reviewed Contribution
changes the published weight in the ad-hoc public. Let visitors filter
available profiles by the exact title of an open sandbox round.

## Start new sandbox MR1 publics with signed Contribution

Use zero Contribution for empty reviewed history and pin that history
from Check through Create and Join. Preserve the scoring path for
previously published publics.

## Rehearse sandbox recovery and fallback

Restore and verify the complete local checkpoint in a disposable
database. Preserve post-checkpoint edits across the preview switch.

## Record the local sandbox cutover

Pin the accepted preview as the local primary. Retain the previous
preview and verify a Firestore-only checkpoint on drive A.

## Record the integrated sandbox acceptance rehearsal

Verify workflow and browser parity, exercise emulator callable transport,
and compare the full imported seed with the pinned archive.

## Plan the integrated sandbox acceptance rehearsal

Record the post-PR168 read-only preflight and specify the browser
journey, disposable Auth and Functions transport, and full seed
integrity checks for Stage 7.

## Add targeted sandbox moderation and restricted export

Filter visitor activity, preview corrections and export redacted
metadata. Preserve replies, later edits, frozen results and the
original audit receipts.

## Use reviewed sandbox task Contribution in future MR1 weights

Add moderator review of completed source evidence in the original
To Do interface. Use the canonical item alignment and pin reviewed
history through Join without changing earlier outcomes.

## Connect the sandbox issue interface to offline MR1

Use the MR1 population and Join code behind the original Check,
Create and Join controls. Supply isolated offline fixtures, keep the
voting-support cutoff and preserve earlier sandbox rounds.

## Enforce the sandbox MR1 Join cutoff

Check the authoritative round within the membership transaction. Update
membership and ISR weights across the round and public together.
Document the effects of three explicit-join relevance rules.

## Rehearse MR1 matching and joining for Bilim and Andim

Verify candidate cohorts, stored ISR weights and explicit Join using
controlled synthetic vectors in a disposable Firestore emulator.
Record the differences between the MR1 and sandbox joining rules.

## Create and join independent sandbox issues

Use Check and Create in the original interface, with an offline public
preview, a lease-bound draft and duplicate title checks. Find and join
open independent discussions. Keep follow-ups available and close
joining when voting support begins.

## Restore sandbox Profile and Values editing

Use the original Profile cards and Values text editor with private,
versioned changes and per-section restoration. Preserve imported data,
synthetic identity and historical vectors. See the Stage 6A plan in
specs/tasks/D2-prototype-migration.md.

## Restore the original To Do workflow in the sandbox

Create tasks once from approved winning steps. Keep manual creation for
label-only winners. Restore assignment, progress, results, completion,
reopening, cancellation, restoration, subtasks and discussion on the
original task cards. Keep historic issues and frozen votes unchanged.
See [the Stage 5 guide](specs/tasks/D2-prototype-migration.md#local-to-do-preview).

## Connect sandbox proposals and votes in the original interface

Create follow-ups in an existing public, propose options with resources
and assigned steps, cast ballots and confirm a transition at 30% ISR
support. Keep turnout separate from support. Show the frozen winner in
To Do. Preserve imported history and the existing manual rounds.
See [the Stage 4 guide](specs/tasks/D2-prototype-migration.md#local-proposal-and-voting-preview).

## Restore sandbox discussion participation in the original UI

Enable messages, replies, reactions, scoped moderator review and manual
closure through the existing sandbox operations. Add local notifications
and refresh controls. Preserve the original archive and keep normal mode
isolated. The new local preview uses port 5048 and temporary test visitors.
See [the review guide](specs/tasks/D2-prototype-migration.md#local-discussion-preview).

## Connect the original dashboard to the isolated sandbox reader

Use temporary local visitors for Stage 2. Keep the existing lease and
membership checks, imported decisions, separate action histories and
private ballot boundaries. The original UI and both earlier previews
remain available. [Review and test guide](specs/tasks/D2-prototype-migration.md#local-visitor-decision-and-review-guide).

## Preserve the prototype in an isolated sandbox preview

Add the Stage 1 offline preview and desktop/mobile comparison harness
under `scripts/stage1`. Reuse the original dashboard and sandbox picker
with three read-only synthetic profiles. Both action archives belong to
the sandbox. Keep normal mode, imported history and the existing emulator
preview unchanged. See [the review guide](specs/tasks/D2-prototype-migration.md#stage-1-verification-and-review).

## Audit integration of the original prototype and sandbox

Document the existing interface, data dependencies, differences between action
histories and proposed migration gates after PR155. No application or data
change. The first implementation stage awaits approval.

## Keep two sandbox visitors in sync on refresh

Refresh discovers follow-ups and updates the selected phase. Refreshing a
reply keeps its parent, and each new task defaults to the adopted profile.
Exercise the complete two-visitor journey against a disposable projection.

## Queue one Free comparison before scheduled Values work

Run the twelve approved requests once through the shared quota ledger and lock.
Keep receipts separate, randomize the two sides and provide a read-only
simulated review tool. No changes to bulk assessments or Firebase.

## Test Values quotation recovery and numbered evidence offline

Replay 40 held profiles without changing their state. Compare exact restoration
against the current validator and prepare six paired domain inputs. No provider
dispatch, scheduler changes or import.

## Resume Free Values regeneration after interruptions

Reconcile mature saved replies against project usage. Retain uncertain charges and stop on billing, authorization or integrity failures. The Windows runner requests system availability during generation, reports daily counts and cools down transient outages. Check every 15 minutes starting five minutes after the hour.

## Filter adoption by demographics and distance

Combine profile ID or name, gender, age range, profession and activity filters with a movable Bilim map pin. Use Geo starts at 1 km and supports 0.1 through 5 km. Compute distance to the profile's home in the isolated sandbox and return only the existing profile summary fields.

## Track work after a sandbox vote

Show the original Bilim illustration next to the signed-in profile picker and remove the place lookup. Approved sandbox rounds support task assignment, transfer, progress notes, completion and reopening. The server stores visitor attribution separately from task views and leaves imported data and voting results unchanged.

## Create follow-up issues and vote in the isolated sandbox

Open fresh rounds for the 76 archived voting inputs without copying earlier ballots. Follow-ups use the selected public's fixed membership and ISR weights. The server checks adoption, weights, turnout and confirmation before freezing a result. Add a profile filter for available ballots.

## Participate in imported sandbox discussions

Keep the 115 chat topics open for manual moderator closure. Store posts, replies, reaction changes and private visitor attribution separately from the D2 import. Moderators can filter activity, remove a visitor's message or reaction and preserve replies. Earlier deadlines, source records and outcomes remain intact.

## Browse imported sandbox history

Search the isolated roster by ID or part of a name, filter by public membership and read the adopted profile's actions and discussions. Imported threads stay read-only. Membership and lease checks apply to every page.

## Keep Free Values regeneration moving after an isolated uncertain reply

Hold the affected profile without resending its uncertain request. Stop scheduled dispatch for the Pacific day after two consecutive or five total uncertain outcomes. Keep the existing billing checks, project quota and operator stops.

## Rehearse the create-only sandbox history import

Bind the binary writer to the isolated sandbox project, check the pinned projection, and compare every created document on read-back.

## Prepare the isolated sandbox history import

Pin the offline 9,150-profile roster and sanitized history projection. Verify both data boundaries without writing a database.

## Implement the isolated D2 sandbox preview

Add emulator-only Google identity, exclusive adoption, an attributed discussion message, restricted moderation, and fictional geography fixtures.

## Specify normal and sandbox operating modes

Record isolated data, fictional geography, Google profile adoption and protected visitor attribution. Prepare the first offline D2 increment for review.

## Prepare Pacific-day Values admission

Make scheduled Values reservations respect the verified Free project's quota day and shared usage while preserving manual rolling allowances.

## Record a simulated Contribution source review

Review six cases and five altered mocks, including F04's false draft when a credible mapping is dropped.

## Verify fresh Contribution worksheet inputs offline

Freeze six request bodies, verify draft and pending outcomes through a capped mock rehearsal, and record the independent review and execution gates.

## Propose a fresh Contribution worksheet evaluation

Prepare six unseen synthetic cases, a held reviewer reference and a bounded Free pilot plan.

## Generate missing measurement questions locally

Remove model measurement questions and validate all six offline pilot worksheets with inline mapping clarification retained.

## Record the local effect-ID Contribution pilot

Preserve six valid first responses, the correct P05 privacy mapping, and the remaining missing model evidence question.

## Assign Contribution effect IDs locally and clarify digital privacy

Check all six pilot cases with local effect IDs, plain model outputs and the clarified privacy mapping.

## Record the revised question-contract Contribution pilot

Preserve six first responses, three valid worksheets, three effect identifier rejections, and zero paid calls.

## Revise Contribution pilot questions and attribution offline

Pin the supported question keys, require clarification for two candidates, and scope observations to the assessed actor.

## Record the corrected-schema free-tier Contribution pilot

Preserve six first responses, one valid pending worksheet, and remaining question and taxonomy failures.

## Diagnose and revise the free-pilot worksheet schema offline

Remove the shared request-hash enum, seal six preview bodies and preserve exact local binding checks.

## Record six-request free-tier Contribution pilot results

Preserve all first responses and the one-shot transport. All six worksheets failed local validation with repeated binding text.

## Prepare a six-request free-tier Contribution pilot

Pin six fresh synthetic worksheet cases, the request bodies and the withheld human-review criteria.

## Implement offline AI-assisted Contribution worksheet replay

Run 14 cases with strict mocked worksheets, deterministic operands and sealed synthetic review controls.

## Revised AI-assisted Contribution assessment plan

Clarify the general and child safety item boundary and plan a bounded offline draft and human review workflow.

## Blinded test of Contribution taxonomy selection rules

Record independent selections and human review flags across the original actions and eight variants.

## Taxonomy selection rules for Contribution assessment

Document the three remaps, their neighboring items and when to flag unresolved evidence for human review.

## Full Contribution replay under alternative taxonomy mappings

Compare action and member ranks and effective vote weights under fixed synthetic inputs.

## Contribution alignment under alternative taxonomy mappings

Replay the same public draws with fixed assessment scores and report changes in alignment and rank.

## Blinded Contribution taxonomy review

Compare independent item selection and scores across 25 calibration decisions.

## Contribution completion evidence and blind rerun

Adjudicate the four disputed effects and test all original effects plus four strengthened completion cases.

## Blinded Contribution calibration review

Compare 21 decisions and document four disagreements at the completion threshold.

## Refined Contribution scoring criteria

Specify outcome and scope before scoring and define evidence thresholds across all five levels.

## Combined offline Contribution calibration

Compare all five levels and document disagreements driven by evidence, outcome scope and attribution.

## Contribution calibration endpoints

Add offline pairs for signed 20 and 100 scores and their adjacent levels.

## Offline Contribution calibration

Compare the four draft action assessments under the five trial anchors. Record separate attribution for the workshop publication.

## Proposed multi-item Contribution scoring criteria

Define five signed magnitude anchors and compare 13 draft effects for author review.

## Resumable free-project Values regeneration

Prepare one Gemini 3.1 Flash-Lite request per applicable domain, with shared reservations and separate review holds for invalid evidence.

## Paired Gemini 3.1 comparison

Compare paired domains across the six pinned profiles and reuse the single remaining control without resending it.

## Matched Flash-Lite comparison and action examples

Compare 831 applicable positions across three configurations and draft four evidence-linked synthetic actions for review.

## Offline quote recovery and action sensitivity

Reconstruct ten uniquely supported excerpts in memory and compare ten four-item probes against the approved benchmark on identical simulated publics.

## Individual item nulls and public coverage

Document explicit insufficient evidence, keep invalid reports on hold and compare alignment across simulated publics of up to 30 profiles.

## Domain pilot recovery and results

Continue collecting domains after a quotation failure and withhold incomplete profiles. Record the 19-request comparison.

## Domain-by-domain evidence pilot

Compare the same two profiles using 19 separately reserved requests and validate each domain before assembling a report.

## Revised two-profile evidence pilot

Distinguish direct and inferred evidence, require explicit unresolved IDs and retain both pilot versions separately.

## Evidence pilot results

The evidence pilot restored one uniquely located sentence from a saved reply and held both profiles for review.

## Recover the Step 2 evidence pilot

Save parsed replies before validation and flag every omitted item for review. Retain the first reservation when replacing the lost reply.

## Two-profile Step 2 evidence pilot

Validate quotes and retain incomplete reports for review before producing a vector.

## Prepare the remaining 28 Values profiles

Select the remaining profiles from the pinned comparison and keep a separate recovery journal for this batch.

## Prepare author-run Firestore Values pilot

Rehearse 25 pinned single-field updates and conditional rollback against a local copy.

## Independent Values item scoring

Remove both domain-relative rules and recheck all eligible source profiles. Keep historical candidates identifiable in the regeneration ledger.

## 2026-12-12 - Validate revised Values Step 2 pilot

Generate relative scores for lower-confidence domains and map high-confidence items directly. UID 315 passed an authorized retry.

## 2026-12-12 - Prepare resumable Values regeneration

Add manifest-bound Step 1 and Step 2 regeneration with keyed taxonomy responses and request accounting.

## 2026-12-10 - Calculate Contribution alignment over 145 items

Carry reviewed action items and public item coverage through offline scoring and voting. Preserve the historical replay version.

## 2026-12-10 - Compare Values stages and derive grounding offline

Add a local validator with private ID lists and an input manifest. Preserve prior and deferred profiles.

## 2026-12-10 - Inventory new Values sources and propose a bounded import

Document local validation, exclusions and free-quota checks. No database access.

## 2026-12-10 - Analyze both Contribution development passes offline

Replayed both reports and separated citation, duration, readiness and taxonomy failures. No scoring changes or provider calls.

## 2026-12-10 - Record revised Contribution trial results

Preserve six first responses and their verified report. Two invalid worksheets and a false ready close the development gate. No evaluation.

## 2026-12-05 - Rehearse the revised Contribution development batch offline

Bind the revised six-case job to PR106 counts and reuse the original transport and strict review logic. No provider calls or additional spend.

## 2026-12-05 - Revised development token counts

Recorded six verified count receipts for the PR105 prompt. Total input increased from 22,055 to 23,747 tokens.

## 2026-12-04 - Offline Contribution prompt revision

Prepared the single general revision from the six development results and regenerated both request sets. Original evidence remains reproducible.

## 2026-12-04 - First six Gemini development drafts

Recorded six first responses. All status and operand values matched. Citation and taxonomy checks failed. Evaluation remains closed.

## 2026-12-04 - Offline development batch runner

Added a single-job runner with disabled paid access, durable reservations and replayable synthetic verification.

## 2026-12-04 - First development batch proposal

Verified six token receipts and documented the offline runner scope and billing questions.

## 2026-12-04 - Verified six development token counts

Recorded 22,055 input tokens across the six pinned Gemini count requests. The count allowance is spent.

## 2026-12-04 - Prepare the development count connection

Connected the pinned count runner to the existing credential loader and HTTPS client behind a disabled admission. Added offline integration tests and provider receipt verification.

## 2026-12-04 — Development token counting

Prepared a six-request count-only integration with strict response validation, exclusive reservations and offline tests.

## 2026-12-04 — Include the Contribution worksheet schema in system instructions

Regenerated both offline batch jobs and added regression coverage for malformed first responses and count envelope parity.

## 2026-12-03 — Offline Gemini Batch adapter

Prepared request and budget manifest, simulated interruption handling and seven offline tests.

## 2026-12-03 — Offline Contribution draft trial

Added isolated synthetic requests, strict worksheet comparison, mock job reservations and a reproducible review sheet. No provider calls.

## 2026-12-03 — Contribution draft-assessment trial plan

Proposed a six-case development pass and six frozen evaluations with separate offline and provider approvals. No trial calls or application changes.

## 2026-12-03 — Approved Contribution benchmark judgments

Recorded author approval of the twelve fixed synthetic benchmark judgments against the exact reviewed inputs, expectations and rubric.

## 2026-12-03 — Verified offline Contribution assessment benchmark

Constructed twelve cases with separate inputs and review expectations. The independent report verifies three pending cases, ten scoring projections and all 360 readings from the retained pilot. [Review sheet](specs/tasks/Contribution-assessment-benchmark-fixtures/REVIEW.md).

## 2026-12-03 — Proposed Contribution assessment benchmark

Drafted twelve evidence cases, expected reviewer decisions and independent verification criteria. [Benchmark plan](specs/tasks/Contribution-assessment-benchmark-plan.md).

## 2026-12-03 — Contribution rehearsal accepted

Six automatic cases and the author’s browser walkthrough passed. Final emulator readback verified the correction and earlier vote. All owned ports closed.

## 2026-12-03 — Contribution review and correction emulator fixture

Added the local-only review and correction walkthrough, persisted journal, actor-bound receipts, cold reconstruction, independent verifier and bounded supervisor. [Contract](specs/tasks/Contribution-review-correction-rehearsal-implementation.md).

## 2026-12-03 — Proposed Contribution review and correction rehearsal

The [emulator plan](specs/tasks/Contribution-review-correction-rehearsal-plan.md) covers evidence requests, reviewer holds, verified corrections, reload and an unchanged earlier vote. It specifies an isolated namespace and a bounded walkthrough.

## 2026-12-03 — Offline Contribution corrections

Implemented the proposed correction workflow for constructed data. Holds affect Checks that need the disputed action. A verified replacement takes effect at its availability cutoff, while earlier generations retain their results. [Contract](specs/tasks/Contribution-correction-implementation.md).

## 2026-12-03 — Proposed Contribution correction policy

The [policy](specs/tasks/Contribution-correction-policy.md) covers disputed evidence, reviewer holds and effective dates for revised assessments. Earlier votes retain their recorded results.

## 2026-12-03 — Offline Contribution review queue

Implemented source-bound assessment of multiple synthetic actions, targeted evidence questions, atomic per-item decisions and independent report triage. Complete current coverage enables a future preview. The example verifies zero Contribution, mark add/remove and compatibility with the retained earlier vote. [Contract](specs/tasks/Contribution-review-queue-implementation.md).

## 2026-12-03 — Proposed offline Contribution review queue

[Review queue plan](specs/tasks/Contribution-review-queue-plan.md) covers multiple actions, missing evidence, separate report decisions and complete coverage for future previews. PR85 merged and passed main CI. This proposal changes no runtime behavior.

## 2026-12-03 - Pending-action review and assessment proposal


## 2026-12-03 — Pending-action assessment accepted in local native/UI rehearsal

All six actual SDK/API cases and the author's manual UI review passed once. New-comment reactions, exact five-action coverage, separate report no-change decision, future normalized Contribution and immutable earlier vote verified by80 native rows/7 assessments/7 generations with numeric error0 and independently reconciled journals. Final1479reads102writes163208B62commits;756.003s, original caps held, all6portsclosed. Retained42raw hash-bound files and offline evidence verifier; session spent/no restart. No provider/live/deploy change.


## 2026-12-03 — Approved pending assessment and bounded native rehearsal preparation

Recorded author acceptance of the exact new comment card/synthetic estimates and report no-change decision. Completed six-case runtime, actor-bound receipt reads and stale-source UI recovery, independent whole-native/source/target/numeric and RPC/API journal audits, and fixed-deadline hidden supervisor.13focused Node/5Python checks pass; conservative offline inventory fits all original limits. Full fresh CI/host gates precede ONE approved local session; no actual SDK/provider/live work yet.


## 2026-12-03 — Pending captured-action review integration preparation

PR84 merged and sections3-8 approved. Added strict retained-source import witness, one-card evidence review/private authority, five-action projection, separate report disposition and new-comment reactions with future preview/unchanged old vote. Default-off real-renderer UI/native guard and independent Python verifier prepared; ten Node/five Python focused checks pass. Real card/report remain DRAFT pending separate semantic acceptance; no actual SDK/browser/provider/live work. See specs/tasks/Contribution-pending-action-review-implementation.md.

Plan one new captured-comment assessment and separate evidence-report triage, with exact author review, versioned five-action/native source coverage, new-comment reactions and future Check while previous votes stay frozen. Specify the legacy mark-channel/import boundary, strict no-default/no-double-credit rules, new disposable paths and finite SDK/UI limits. Reconcile checkpoint/roadmap with merged PR83. Documentation only; no implementation, new annotation acceptance, runtime/provider/live/deploy or spent-session rerun.

## 2026-12-03 - Assessed-history UI human review accepted

Author accepted the local UI. Final independent78row source/action/member/board audit matched exactly with original charges carried once; four-member stored winner/task and continuing pending report/feedback verified. Fresh343reads/92writes/217709bytes/37commits; cumulative1995reads/222writes/470251bytes/91commits, API194/37. Owned services stopped/all6portsclosed, new60/75min limits held. Preserve original first-run lifetime limitation; no actual8case rerun/provider/live/deploy. Retain exact raw evidence/hashes and reconcile roadmap/handoff; final PR83CI/explicit merge next.

## 2026-12-03 - Approved human-only assessed-history continuation

Prepare a separate fixed review session with verified original-charge floors, exactly-once carry/reload and nonrenewing deadline shortening. Reuse unchanged source/math/voting/renderers; independent review source/numeric/resource auditor and human-only offline preflight pass five focused Node checks. New105-source admission/full fresh CI/host gates precede one60-minute review within75minutes total. No actual eight-case rerun, original evidence rewrite, live/provider/deploy change.

## 2026-12-03 - Assessed-history automatic evidence and human-review gate

Retain exact eight-case SDK/API pass and independent102row source/calculation error0. Human preview remains unaccepted after a stopped supervisor; original elapsed exceeds its outer lease and compliance is not claimed. Preserve all charges, raw evidence and closed-port proof. Add durable supervisor events/tracebacks and non-renewing wall/monotonic deadlines with four Python regressions. Propose a separately approved human-only continuation; no actual automatic rerun, new runtime window, provider/live/deploy change.

## 2026-12-03 - Assessed Contribution history local integration

Prepare a separate guarded native source/assessment publication bridge and actual-renderer UI for the four reviewed captured assessments. Pending reports/new feedback remain separate; Check/Join/vote history stays frozen. Strict chunks/review/source-head CAS/native commit receipts and independent full-source/action/member/board audit; ten focused checks and finite SDK-envelope inventory pass. Exact admission/full fresh CI/host gates precede the single approved emulator session and human review. No original source/math/card/voting/docs/live/provider/deploy change.

## 2026-12-02 - Assessed Contribution history emulator/UI proposal

Plan a new guarded local integration of the four approved captured assessments into future Check/Join/frozen voting, with native publication/current-head completeness, per-action explanations and append-only pending evidence reports. Specify exact new disposable paths, finite budgets/eight cases/human review and immutable prior histories. Reconcile roadmap/component/handoff with merged PR81 and accepted source/capture/assessment work. Documentation only; no code, docs/, database/provider/session/deploy or old allowance rerun.

## 2026-12-02 - Automatic closure with continuing feedback; capture plan

## 2026-12-02 - Approved captured assessments verified offline

Four exact author-approved synthetic cards entered the existing source/calculation/history bridge. Single16case pilot and independent full action/member/board comparison passed with error0 in1.954s; original resource/time limits held, no rerun. Retain raw approval/receipt/frames/progress/hashes. Allowance complete/spent; final PR81CI/review next. No original math/source/capture/voting, docs/, provider/SDK/live/deploy change.

## 2026-12-02 - Offline captured-action assessment intake

Implement strict evidence/unit/effect intake, hash-bound review capability and conservative publication/source bridge with independent Python, a gated finite parent and four complete draft review cards. Focused6Node/4Python checks pass;16case/numeric validation uses separately constructed unit controls. Author review/positive actual120s pilot still pending. No original source/math/capture/voting, docs/, provider/SDK/live/deploy change.

## 2026-12-02 - Captured-action assessment proposal

Plan four evidence/assessment cards and a separate strict offline bridge from accepted captured events to Contribution calculations. Preserve effect signs, explicit duration/experience/Result provenance, new assessment availability/cutoff and immutable feedback/vote snapshots. Proposed120s four-action pilot follows author card review, with no model cost. Documentation only; PR79 merged/main CI passed, capture allowance spent. No code/data/docs/provider/SDK/live/deploy change.

## 2026-12-02 - Contribution capture accepted

Six guarded emulator cases and author manual UI review passed. Final independent100-row audit confirms automatic final-task closure with ongoing comments/reactions and immutable source epochs; captured assessments stay pending. Original supervisor stopped all owned processes/all6portsclosed.1337reads/133writes/162728bytes/38commits, all original caps held; no rerun/extension. Final evidence and explicit raw-report bookkeeping annotation retained; final PR79 CI/review next. No production/provider/docs/rules/deploy change.

## 2026-12-02 - Isolated Contribution capture

Automatic final-task closure with continuing member comments/reactions and Completed access. Separate guarded native commit records, atomic receipts/closure, append-only source epochs, compact diagnostic hashes and independent Python audit. Eight focused checks passed; exact admission/full CI precede the single approved emulator session. Newly captured actions remain assessment-pending; no docs/, live scoring/data, provider, rules or deploy change.

- Record author decision: all-task completion closes work automatically; members can still comment/react afterward. Keep completion and feedback availability separate, with immutable later source epochs.
- Prepare exact guarded emulator writer/UI/resource/acceptance proposal and preserve assessment-pending truthfulness. Documentation only; no runtime/data/provider/DB/live/deploy/docs changes.

## 2026-12-02 - Offline Contribution source-history acceptance

- One source-pinned32-case smoke passed:17 complete selections/15 expected refusals,44 independent action readings/4 bridge rows, max error0 in1.5s. Raw/hash-verified evidence retained within limits; no rerun.
- Preserve fixture_bound assurance and old arithmetic/history data. Actual capture/auth/source writer/population/live integration remain separate; no DB/provider/deploy changes.

## 2026-12-02 - Approved offline Contribution source resolver

- Add strict synthetic source schema/IEEE754 hash binding, explicit closure/availability/ordinal/context/membership selection and immutable history bridge; preserve existing calculators and vote policies.
- Independent Python validates full selected fields, refusals and numeric results;32 declared cases and focused hash/Join checks pass. Precommitted finite smoke/full CI precede acceptance; no SDK/source capture/provider/live changes.

## 2026-12-02 - Next Contribution source-history plan and roadmap reconciliation

- Record verified PR75 merge/completed local arithmetic-voting-UI stage and distinguish it from the live C=1 path. Preserve historical roadmap baselines and independent C3/X/data/access gates.
- Propose a versioned offline source-history resolver for explicit event/closure/context/membership evidence, unchanged math and frozen cutoffs. Planning only; no source acquisition, automatic capture, DB/provider/runtime/deploy work.

## 2026-12-02 - Contribution UI human review accepted and preview closed

- Author accepted manual local review; final independent4-member stored score/winner/task audit max error0. All8 automatic cases remain passed, one requested review extension, no rerun.
- Final cumulative usage retained within caps; exact owned processes stopped/all6 ports closed. Raw/hash-verified evidence saved. Browser automation unavailable; no automated visual/keyboard/viewport claim. No live/provider/deploy changes.

## 2026-12-02 - Author-requested human review extension

- Prepare one60-minute review-only continuation after the first preview expired cleanly without human actions. Carry all prior SDK/API/path charges forward; fresh namespace/nonce, no automated matrix rerun.
- Preserve first-preview final closed-port/journal evidence; original caps and source remain, browser/manual acceptance still pending. No live/provider/deploy changes.

## 2026-12-02 - Contribution UI eight-case emulator matrix passed

- Preserve one actual source-pinned run: all8 SDK/API cases and independent numeric/stored outcome checks passed, max error0, within finite limits.
- Browser-control tools failed before connection. Manual human browser acceptance and scheduled process/port closure remain pending; PR75 stays draft. No live/provider/deploy changes.

## 2026-12-02 - Approved Contribution local UI integration

- Add isolated guarded API, bound drafts/atomic Create, actual-page fixture adapter, signed ISR versus voting power and frozen-round read models. Reuse accepted immutable Contribution source and command service.
- Both-order installed-codec preflight includes a complete human flow and idle refresh reserve; no actual session until source-pinned admission/full CI/readiness. No live/provider/docs/rules/deploy changes.

## 2026-12-01 - Contribution application/UI local integration plan

- Record the next actual-page fixed-scenario integration, explicit signed ISR/voting power, frozen round, actor/cache/version/legacy boundaries and source limitations.
- Propose a new exact local target/path/resource allowance, eight automated cases and bounded human acceptance. Planning only; no existing experiment/deploy/provider allowance reused.

## 2026-12-01 - Contribution voting tiny SDK acceptance completed

- One approved six-case actual emulator run passed independent stored-data parity, replay/refusal, management/voting/ToDo, Join/freeze race and parent-forced checkpoint recovery. All original limits held; ports closed; raw evidence retained.
- Retain original nominal inventory; add offline both-race-order coverage and precise error reporting. No additional SDK run or application/live/provider/UI changes.

## 2026-12-01 - Approved tiny Contribution voting SDK integration

- Add exact isolated guard/SDK/reconstruction and sealed generations, actor-bound replay and management support, Join/freeze CAS and outcome/task persistence.
- Add independent decoded-data checks and six-case preflight, finite supervisor/parent-recovery proof and source-pinned admission. No actual emulator run at this checkpoint; startup RAM gate remains enforced.
- Application, provider/live data, UI, rules and historical evidence unchanged.

## 2026-12-01 - Approved Contribution voting and freeze boundary

- Preserve signed ISR while using distinct nonnegative voting power consistently for options, management and turnout. Zero-power ballots cannot establish a winner; members remain included.
- Add pure immutable history/generation/Join/freeze helpers and independent Python aggregation, reusing the retained120-action pilot; no legacy dispatcher/math changes.
- Record approved policy/snapshot boundaries and separately gated tiny SDK proposal. No DB/provider/deploy/source generation or old-budget reset.

## 2026-11-30 - E1 actual SDK parity and recovery-proof gap

## 2026-11-30 � Contribution E1 recovery proof completed

- One explicitly approved additional emulator case proves parent-forced shutdown, same-deadline/counter resume from stored cursor 4, and independent 360/72 read-back parity. Retain all original attempts and evidence.
- Original global caps respected; all ports closed; E1 SDK-only acceptance complete. Application scores, production, providers, UI and rules remain unchanged.

## 2026-11-30 � Approved E1 forced-shutdown proof preparation

- Add one explicitly approved parent-kill verification case with hash-bound completed-session carry; retain all old charges, cases, paths and deadlines under the unchanged global limits.
- Preflight the fresh seed and same-deadline recovery before launch; require successful parent termination and actual stored cursor 4 on resume. No additional emulator case executed at this checkpoint.

- Retain the complete a42e486 SDK matrix/read-back:10 harness flags,1446 action readings/297 member rows exact, all original caps with prior charges and all ports closed.
- Audit distinguishes checkpoint restart from unproven parent-forced termination; keepalive/termination proof corrected and offline owned-process test added. No extra emulator test performed.
- Propose one explicit120s parent-kill verification with a new declared per-case allowance under unchanged original global limits. PR71 remains draft pending acceptance; no application/live changes.

## 2026-11-30 - E1 resolver constructor failure retained and corrected

- Retain the approved startup continuation at60fe651: startup succeeded, first case failed before writes; charge1 read,64.296s combined time/11.828s case time. Nine cases remain unrun; ports closed.
- Preserve resolver construction while refusing DNS queries; test actual installed-gRPC channel initialization offline. Preserve primary-error reports through SDK cleanup failure.
- Prepare explicit remaining108.17s case1 continuation and durable counter/attempt carry without resetting any original cap. No repeat executed or application/production changes.

## 2026-11-30 - E1 startup refusal retained; loopback correction

- Preserve the sole emulator attempt: startup refused numeric loopback lookup, zero cases/RPCs, ten unrun, all ports closed. Retain35.64s/file charges.
- Permit only literal127.0.0.1 identity lookup locally; external DNS/TLS/network still refused. Add regression and an explicit bounded continuation proposal; no automatic rerun or scoring change.

## 2026-11-30 - Contribution E1 guarded implementation

- Implement isolated target/path/wire guards, durable attempted-RPC accounting, source sealing, staged diagnostic outputs and immutable receipts with original-deadline recovery.
- Add independent SDK read-back audit and fixed ten-case supervisor/admission. Offline inventory and regression checks pass; actual emulator acceptance remains pending at this source checkpoint.
- No live scoring, source Values, UI, rules, provider or deploy changes.

## 2026-11-30 - Contribution emulator persistence/replay proposal

- Record PR69 merged8e5125c/main CI passed; propose a separate default-off tiny SDK persistence/read-back slice using the frozen120-action pilot.
- Specify exact demo target/path exception, finite session/resource accounting and ten acceptance cases. No new voting weights, runtime/data/model/rules/UI/docs changes or experiment execution. Implementation requires explicit scope approval.

## 2026-11-30 - Offline Contribution and CR/CS pilot

- Prepare current-issue CS/current CR once per public, then independent historical CR per action; preserve signed effects and origin marks. Add pure JS calculator, independent Python checker and strict null/provenance/immutable-snapshot regressions.
- Add signed C normalization and separate Values aggregation without changing application placeholders, old scoring or live data. Capture approved domain mapping and current-only CS precedence over the amendment.
- Generate the bounded24-profile/120-action synthetic pilot and compare360 readings exactly; retain initial duplicate-source refusal and superseded snapshot-inconsistent evidence. Source freshness, actual AI vectorization, negative-final-ISR and emulator integration remain unproven/separate.

## 2026-11-25 - E1 six-case bounded completion

- Finish the approved six-case admission once:100/301 full Node/Python and9150-record structural19 passes;1000 Node exact but audit timeout,9150 candidate timeout, structural100 timeout. No new technical stop.
- Retain source/seed/cumulative charges and all prior evidence; measured I/O deltas and an observed successful checkpoint retry.802MiB reserved/1GiB,182.38MiB peak RSS/512; no limit reset or increase.
- E1 engineering increment review-ready in PR67; C3b/full-population readiness remains NO-GO. No production, policy, source import, provider/DB/loader or deploy action follows.

## 2026-11-25 - E1 recovery passes, checkpoint IO fixes and bounded completion

- Retain approved continuation: all three remaining recoveries pass; seven matrix passes include exact100/300-profile results and fewer data/index/journal writes.
- Preserve301/1000 EPERM failures and interrupted9150 oracle; fix immediate technical stopping and durable bounded checkpoint replacement retries/diagnostics. No capacity replay or cap reset.
- Draft PR67 includes a source/seed/quota-bound six-case completion proposal (12 minutes); new approval needed for fresh deadlines. Production/math/fixtures/C1/C2 unchanged; zero provider/data/deploy operations.

## 2026-11-24 - E1 bounded I/O batching and stopped recovery evidence

- Record authorized PR65/66 merges4add752/eb50bae and main CI. Add explicit E1 private-file batching, pre-write reservations, checksummed afterimage replay, resumable artifact prefixes and exact v1 compatibility tests; production math/fixtures/C1/C2 unchanged.
- Preserve one actual-process recovery pass and the next source interrupted by an atomic-temp stat race. Fix owned monitor handling/fail-closed behavior; no capacity matrix or automatic rerun.
- Prepare source-bound one-time continuation with old quotas/work/bytes/attempts carried and one explicitly proposed fresh deadline. New approval required by E1 section5. Full Node339 passed/seven skips; Python243/four skips. C3b NO-GO; zero data/provider/loader/deploy operations.

## 2026-11-24 - C3a-E1 bounded offline efficiency proposal

- Propose coalesced private-file writes and checkpoint journals with exact parity, pre-write cumulative reservations and crash recovery under unchanged resource ceilings.
- Specify one12-case follow-up matrix and four small interruption regressions (32 minutes admitted time total), shared1GiB new-file budget; execution needs explicit review/approval. PR65 remains open; C3b stays NO-GO.
- Documentation only; no runtime/scoring/fixture/test/docs/rules changes, capacity run, source import, database/provider/credential-loader operation or deployment.

## 2026-11-24 - C3a offline prototype and measured capacity limits

- Record PR64 merged6dcb966/main CI. Add isolated disk-backed synthetic evaluator/Create/Join/Values/tally compatibility adapter, segmented offline artifacts, bounded readers and offline SDK serialization; production modules/C1/C2/docs/rules unchanged.
- Preserve fixed24-case run:13 pass/11 refused or unproven, small exact parity through301/302 Join members; larger cases timed out. C3b NO-GO. No cap increase, source import, provider/database/loader call or deployment.
- Add independent read-work pre-reservation/refusal after the frozen matrix; report the source-version distinction and conservative combined bound. Preserve failed preflight/helper runs. Full validation and next offline efficiency proposal recorded in HANDOFF/spec/evidence.

## 2026-11-24 - C3 population parity and capacity plan

- Record accepted C2b PR63 merge aae2ff7/main CI. Propose bounded offline streaming scorer/format prototype, then separately gated source/resource/emulator/population/recovery work.
- Separate current-engine numerical parity from unimplemented marked-X/direct-candidate policy; preserve old limits/artifacts and defer actual source/vector/flag gaps. Documentation only; no DB/provider/runtime/rules/docs changes.

## 2026-11-24 - C2b author usability accepted

- Record completed member/Join/Create/proposal/voting/winner/task/results-persistence review after layout, two-row explanation and visible Save corrections. PR63 ready for explicit author merge; C3/live gates remain separate.

## 2026-11-24 - C2b visible task result actions

- Restore visible blue task/subtask Save buttons in fixture mode; their inherited accent variable was undefined. Author accepted proposal/voting/winner/task checks.

## 2026-11-24 - C2b usability layout correction

- Group similar fixture issues in one rounded list with horizontal dividers; reuse the standard full-width rounded explanation textarea and label spacing. Member-list and Join checks accepted by author.

## 2026-11-24 - C2b tiny emulator application/lifecycle integration

- Default-off generation adapter, bounded backend commands and actual application renderer/cache integration; unchanged Lifecycle/ISR math. Unsupported legacy consumers refuse the new format.
- Final SDK fixtures/retries/races/replay passed: max12411B commit/2817B document,63.281s/120.39MiB; independent tally/task audit passed. Node316 passed/seven skips; Python227/four skips.
- Browser Create/reload, members/Join, options/messages/voting/tasks/results/comments verified. Human usability pending; no provider/live/rules/docs changes or population/scoring acceptance.

## 2026-11-24 - C2b application/lifecycle/browser proposal

- Record PR61 merge d7f5c30 and successful main CI; preserve C2a evidence and limitations.
- Refresh consumer inventory and propose one bounded emulator-only adapter/command/UI integration scope, with internal milestones, complete-generation decisions, finite guards and human review.
- Node293 passed/seven skips (unchanged rerun after subprocess timeouts); Python224/four skips, links/source anchors and documentation diff verified.
- Documentation only. No implementation, emulator/browser run, provider/data/rules/docs/ change; C2b implementation/path approval and later C3/live gates remain separate.

## 2026-11-23 - C2a isolated emulator publication slice

- Add experimental reads-first SDK publication, guarded loopback commands, pinned complete pages/replay, successor Join and phase fencing; application/runtime/scorers unchanged.
- 22 tiny emulator scenarios pass, including actual conflict/retry, lost responses, restart, strict UTF8/missing-node/mirror/authority refusal. Largest commit9318B/document2718B;46.172s/114.85MiB under original limits.
- Node293 passed/seven skips; Python224/four skips. Zero provider/live operations; rules/docs unchanged; C2b/C3 remain separately gated.

## 2026-11-23 - Review and reconcile C1 offline publication prototype

- Reconcile draft PR50 onto current main, preserving C1 and CBC/Values/recovery histories and prior reports.
- Fix author-approved C1 gaps: enforce current mirror consistency and refuse invalid UTF8 without replacement decoding;29 focused cases pass.
- Node282 passed/six skips; Python222 tests/four skips. New bounded report preserves old artifacts; C2a proposed separately. No C2/runtime/data/AI operation.

## 2026-11-23 - R1 live recovery verified complete

- Author completed optional metadata recovery:224 desired, zero conflicts; bound journal has224 acknowledged applies. Private completion receipt saved.
- No agent production writes or AI calls. Sixteen unresolved grounding cases remain separate.

## 2026-11-23 - R1 author-runbook path correction

- Correct escaped Windows path formatting using absolute PowerShell-compatible forward-slash paths. No utility, scope, plan or runtime change.
- PR58 merged and live step approved; fresh read-only verification before224/desired0/conflict0. Author apply remains pending.

## 2026-11-23 - R1 optional Values metadata recovery preparation

- Source-bound224-profile plan for three absent historical metadata fields; exact dotted updates preserve grounding metadata/Values and exclude16 unresolved cases.
- Reuse guarded journal/retry/rollback through a strict store adapter; previous recovery modules and application/scoring code unchanged.
- Synthetic CLI/SDK rehearsal applied224, retried without duplicate writes and restored241 full documents. Actual live read-only plan ready224/zero conflicts; author-only runbook prepared.
- Node253 passed/six skips; Python220 tests/four skips. No R1 production writes, provider calls, deployment or docs/ edits.

## 2026-11-23 - Scoped read-only DB completeness audit

- Record author-verified224 grounding patches; audit25,667 approved-path documents against D1 backup with redacted private receipts.
- No missing historical scoped documents or emptied projected fields;9,150 embeddings pass current structure/source-hash checks. Message authors resolve;184 counter differences predate the audit.
- Four user archives lack grounding metadata for16 deferred cases. Verified sources contain224 sets of optional metadata; propose separate recovery/regeneration/counter decisions without executing them.
- Node253 passed/six skips; Python200 tests/three skips. No agent database writes, provider calls, deployment or docs/ edits.

## 2026-11-23 - Grounding metadata dry run and recovery rehearsal

- Log16 unresolved cases for post-DB-audit restoration; freeze224 verified candidates and source hashes.
- Add minimal five-field metadata planner, CAS apply, verification and journaled retry/rollback; no application/scoring or Values edits.
- Live read-only plan ready224/zero conflicts. Synthetic SDK/CLI apply/retry/rollback restores241 complete documents and leaves16 deferred untouched; uncertain ownership blocks rollback.
- Node253 passed/six skips; Python180 tests/three skips; opted-in emulator test passed. Author-only live runbook prepared; no production writes, AI calls or deployment.

## 2026-11-23 - Integrate read-only grounding inventory PR #55

Author requested merge #55. Reviewed implementation58eafe8 is current with main and passed all checks. Update integration status and verify the final head/main checks; inventory results and tool behavior are unchanged. No profile changes, metadata dry-run/apply, source repair, regeneration, provider call or deployment.

## 2026-11-23 - Inventory existing-profile grounding without writes

Add a paginated, allowlisted read-only inventory with strict UID/hash/Values provenance, explicit retained UID-map/list artifacts, exact null-group codec, conflict detection and sanitized atomic reports. Observed240 taxonomy payloads:224 verified recoverable and16 unresolved;8,911 users have none. No source/profile changes, AI calls, data apply or deployment. See specs/tasks/Values-grounding-inventory-report.md for evidence, tests and proposed next scope.

## 2026-11-23 - Integrate CBC verification #53 then Values grounding #54

Author authorized ordered merges. #53 merged as7288a63 after final checks passed. Retarget and reconcile #54 to main without implementation/test changes, verify its final CI before the authorized merge, then check main. No deployment, profile inventory, regeneration, database write or backfill.

## 2026-11-23 - Calculate and retain Values overall_grounding

Both future pipeline stages calculate the plain mean of all ten domain grounding values and finalize schema1.0, replacing model summaries. Add strict pure validation and raw/Firestore-map metadata adapters; formatter preserves canonical metadata alongside unchanged flattened Values. Keep existing confidence semantics and public Values weighting. No provider calls, profile backfill, live data operation or deployment. See specs/tasks/Values-grounding-offline-implementation.md for tests and limits.

## 2026-11-23 - Verify CBC scoring in isolated emulator and browser

Test-only verification of actual Check/Create/Join, category CBC and frozen legacy multiplier, independent Python audit, uncapped preview/saved counts and members list. Synthetic demo-mr1 on8189 only; zero paid calls or production changes. Temporary services stopped. See specs/tasks/CBC-emulator-report.md and the separate offline overall-grounding plan.

## 2026-11-23 - Integrate documentation #51 then CBC removal #52

Author authorized both merges in order. #51 merged as 70749a0 with checks passed. Retargeted #52 to main and reconciled without application/library/frontend changes; update integration status and verify the reconciled head before its authorized merge. No deployment, data operation, new provider call or X/Values implementation.

## 2026-11-22 - Remove issue-specific CBC adjustment

New issues use the existing education-category CBC table without an issue/reference multiplier. Removed the field from all 100 Analyzer examples and rebuilt the derived library offline with identical embedding inputs/vectors. Updated Analyzer/Expertise/PD-9 documentation and recalculated worked examples.

New scoring version mr1-cbc-table-1; frozen legacy multipliers remain for historical Join/audit and completed Create replay. Unfinished old drafts must Check again. Browser and D1 checker recognize both policies. Historical paid approvals remain immutable and invalid for the changed contract; isolated tests retain old evidence. No provider calls, data migration, rules changes or deployment. See specs/tasks/CBC-table-only.md for validation.

# CHANGES

## 2026-11-21 - Reconcile author documents and specify X/Values updates

Transplanted eight author-edited documents from the old checkout onto current main while preserving paired-reference math and corrected examples. Recorded strict UB<Theta pruning, retained MVP D/G/top-300 approximation, directed child-to-carer eligibility/version/data plan, and Values 1.0 host-calculated grounding mean plus metadata-only recovery/backfill requirements. CBC/cutoff-boundary assumptions remain explicit review items. Documentation only; no runtime, data/profile writes, vectorization, paid call, rules or deployment. See specs/tasks/X-eligibility-values-reconciliation.md.

## 2026-11-18 - Complete C1 offline publication protocol prototype

Merged approved design #49 and implemented the authorized fake-store protocol: immutable typed manifests, leases/checkpoints/seal, bounded atomic activation, source/catalog/phase fences, frozen replay and safe never-published cleanup. Tiny failure/restart/race traces and 25 focused Node tests pass; measured constant fake activation inventories, not Firestore sizes or population acceptance. No application/runtime/scoring, database/import, provider/loader, browser/rules/docs/ or deployment change. See specs/tasks/M3-generation-protocol/README.md.

## 2026-11-18 - Design immutable generations and atomic publication offline

Prepared the approved Phase C design: private byte-bounded immutable builds, source/catalog fences, lease/resume/seal/activation, frozen replay and generation-consistent readers, Join, lifecycle/tally and recovery. Inventoried existing map consumers and documented stale-client/access and live-writer prerequisites. Proposed separate C1 fake-store protocol scope. Documentation only; no runtime/math/schema, docs/, provider, database/import, rules or deployment change. See specs/tasks/M3-generation-publication-design.md.

## 2026-11-18 - Ordered capacity plan and audit merges authorized

Author ordered #47 then #48. Plan #47 merged as 19c46e2; audit #48 targets main with the accepted tree preserved. Final head/merge-preview checks and merge receipt are verified through GitHub before closeout. Phase C design remains separately gated; no application, paid API, database or deployment operation.

## 2026-11-18 - Complete bounded offline publication capacity audit

Measured complete synthetic Check/Create/replay/Join envelopes and an audit-only lossless codec. Of 22 fixtures, 19 completed and three stopped at the unchanged timeout; 19 distinct calculations at 9,150 members still need 13,793,088 compact Create bytes, exceeding the request guard. Recommend separately approved Phase C design. Added byte/parity, codec and resource/network refusal tests, source-pinned reports and exact admitted receipt coverage. No application/runtime/docs/ change, paid call, database operation, import or deploy. See specs/tasks/M3-capacity-audit/README.md.

## 2026-11-18 - Plan full-population capacity and memory work

Documented verified subset-size and resource blockers, exact Create/replay/Join measurement scope, bounded lossless codec audit, and conditional paged-scoring/atomic-publication designs. Recommended Phase A offline audit first; application persistence, imports, physical-atomicity changes and deployment remain separately gated. No runtime change, paid call, data operation or new benchmark. See specs/tasks/M3-capacity-memory-plan.md.

## 2026-11-17 - One-case retest merge authorized

Author authorized PR #46. Its conflict-free main merge preview matches the tested tree; final CI/merge receipt are verified through GitHub. The case-specific quotation pass and immutable evidence are retained. No deployment, new paid allowance or full-population capacity change is included.

## 2026-11-17 - Real quotation-v2 retest passes the prior failing case

Executed the explicitly approved two-call retest privately. Both stages pass with source-backed aspect text, home/building, no repeated question and full 81-rule/19-domain coverage. Reported-token estimate US$0.003079; reserved US$0.258048. Preserved raw evidence and added offline regression; no score/public/database write/deploy. General model and full-population acceptance remain gated. See specs/tasks/M3-one-case-retest-result.md.

## 2026-11-17 - Prepare bounded one-case quotation retest offline

Added a distinct cached one-case plan and exact two-call/US$0.27 runner profile, preserving the old four-call profile and historical receipts. Fake SDK tests verify send/count/budget/profile/source/restart refusals. No application change, paid call, private-loader use, database operation or deployment. See specs/tasks/M3-one-case-retest.md.

## 2026-11-17 - Ordered pilot-evidence and quotation-fix merges authorized

Author authorized #44 followed by #45. #44 merged as 137f7b4; #45 now targets main with an identical conflict-free tested tree. Final CI/merge receipt are verified through GitHub. Real-model compliance of the new quotation prompt remains unverified; no new spending or deployment is authorized.

## 2026-11-17 - Align staged quotation instructions with effective source

Staged prompt v2 names EFFECTIVE_JSON consistently in schema descriptions and quotation instructions, distinguishing source quotes from reference titles. Wire shape, exact validator and scoring math stay unchanged. Actual copied-title output remains rejected; historical artifact hashes match. Node 231 passed/six skips, Python 140 run/two skips. No paid retest, loader access or deployment; see specs/tasks/M3-quotation-contract.md.

## 2026-11-17 - Actual two-stage pilot validates clear repair, refuses copied aspect

Executed author-approved four-call pilot with private existing loader. Clear repair passes; narrowed mixed request gets home/building correct but copies reference title into aspect text, safely refused. Reported-token estimate US$0.004735; additional reserved US$0.516096. No retry, scoring, publication or deployment. Preserved raw evidence and added a rejection regression; proposed offline quotation instruction alignment without relaxing validation. See specs/tasks/M3-two-stage-pilot-result.md.

## 2026-11-17 - Offline two-case staged pilot preflight

Prepared exact cached cases, request/schema bindings and a fail-closed pure guard with a proposed separate US$0.55 ceiling. Synthetic tests cover four-stage sequencing, duplicate/changed requests, malformed/truncated replies and accounting failures. No API/credential/database/deployment operation; the exact durable SDK adapter is fake-fetch tested; new allowance/private-loader invocation and execution remain gated. See specs/tasks/M3-two-stage-pilot.md.

## 2026-11-17 - Staged Analyzer local acceptance and ordered merge authorization

The local created public/member list and independent 20-member score audit pass. Author explicitly authorized PR #42 followed by #43. #42 merged as e19bfc0; #43 now targets main with an identical conflict-free tested code tree. Final-head CI/merge receipt are verified through GitHub. Deployment, new paid calls and full-population acceptance remain gated.

## 2026-11-17 - Emulator-only staged Analyzer integration

Implemented the approved two-stage LOW context contract with server-bound source facts, unchanged scope proofs, typed domain judgments, full receipts/provenance and unfinished-draft recheck. Check/Create/Join and location/clarification/storage scenarios pass on isolated Firestore with fake SDK/vectors/places. Old model records, completed replay and scoring math remain intact. Human preview review is pending; no paid call, deploy or production mutation. See specs/tasks/M3-staged-runtime-report.md.

## 2026-11-17 - Selected existing model LOW improves fixture; comparison canceled

Followed author choice to keep cheapest gemini-3.1-flash-lite and move forward. One LOW check uses home and correct lock/choice handling, but four false scope reasons remain; no acceptance/repair/public writes. Cumulative 24 reviews, US$0.482644 reserved under original US$0.50 with full native-capacity thinking buffer. Prepared concrete emulator-only runtime/typed-reason integration plan instead of more model comparisons. See specs/tasks/M3-cheapest-low-report.md and M3-emulator-staged-integration.md.

## 2026-11-17 - Offline Analyzer quality/model evaluation plan frozen

Recorded baseline failures, source/receipt manifests and eight quality fixtures with explicit human-judgment boundaries. Official research identifies omitted thinking/default minimal and prepares current 3.1 LOW versus stable 3.5 Flash-Lite LOW, no actual model change or calls. Two-request scenario fits original US$0.50 reservation, but exact generateContent thinking-budget verification is mandatory before execution. Node 205 passed/five optional skips; Python 140 run/two skips. See specs/tasks/M3-analyzer-evaluation-plan.md.

## 2026-11-17 - Actual staged check completes coverage but fails factual quality

Approved one request at 23 total reviews merged 19 actual domain rows plus 81 scope proofs, with no repeated choice. Eighteen false scope claims persisted under context reasons and the home anchor became named_place; semantic acceptance withheld, no model output repaired or member/public data written. US$0.368110 reserved under original US$0.50; review allowance exhausted. Preserved artifacts and proposed offline model-evaluation planning, not more paid prompt trials; see specs/tasks/M3-staged-check-report.md.

## 2026-11-17 - Offline staged review preserves full chain with scope proofs

Implemented isolated decision fixtures, parity-tested scope predicate, immutable 81-proof/19-domain partition and strict complete merge. Domain request 14,742 bytes; no provider calls or application integration. Node 197 passed/five optional skips; Python 140 run/two skips. Original rankings, math, scope rules, models and library unchanged. Integration/trust/storage limits and optional exact 23-review check are documented, not authorized; see specs/tasks/M3-review-stages-offline.md.

## 2026-11-17 - Prototype schema admitted with complete but semantically faulty review

Executed approved one-call check at 22 cumulative reviews under original US$0.50. All 100 keys returned, but repeated settled clarification and 18 false scope reasons prevent semantic acceptance. Non-pass produced no scores. Fourteen embedding texts/POSTs, US$0.351880 reserved; no further call or integration/live change. Preserved actual outputs, quality regression and offline staged-review proposal; see specs/tasks/M3-prototype-check-report.md.

## 2026-11-17 - Isolated complete-candidate review prototype verified offline

Added keyed explicit verdict experiment, raw duplicate-key refusal and unchanged-validator projection with non-pass-only deferral. Full 100-ID request fits current input envelope for the pinned case; output/grammar admission remains untested. Node 186 passed/five optional skips; Python 140 run/two skips. No runtime integration, paid call, math/model/library or production change. Prepared exact request/audit and optional one-call 22-review proposal under original US$0.50; see specs/tasks/M3-candidate-review-prototype.md.

## 2026-11-17 - Focused v5 check reached review ceiling; raw-chain coverage rejected

Executed the approved two cases once each at 21 cumulative reviews under original US$0.50. Blanket personal-help exclusion and repeated lock choice disappeared, but the lock response omitted decisions for 98 of 100 candidates and was correctly rejected. Fourteen embedding texts/POSTs, US$0.331466 reserved; no further calls or live changes. Preserved all outputs/receipts and prepared offline candidate-review protocol proposal. See specs/tasks/M3-two-case-report.md.

## 2026-11-17 - Confirmed clarification precedence and personal-help eligibility

Author confirmed both interpretation rules. Prompt v5 respects explicit narrowing and prohibits invented public-policy-only exclusion while preserving genuine scope/reference limits. Added offline regressions and retained literal failed outputs. Node 178 passed/five optional skips; Python 140 run/two skips. No new API calls or allowance/live changes. Proposed targeted two-case actual check needs one extra cumulative review slot (21 instead of 20) within the SAME US$0.50; see specs/tasks/M3-confirmed-context-rules.md.

## 2026-11-17 - Bounded aligned pilot completed with two quality findings

Completed all 14 pinned case outcomes, preserving two source-verified v3 cases and running 12 v4 reviews. Ten pass, three clarification and one not_consistent; repeated clarification and unsupported public-policy-only reasoning remain unresolved. Nineteen cumulative reviews, 13 embedding texts, US$0.296917 reserved under original limits. No more calls, live writes or deployment; report specs/tasks/M3-aligned-pilot-report.md. All passes are single-reference; no multi-reference/full-population acceptance claimed.

## 2026-11-17 � Grounding prompt v3 and two actual pilot passes

Author-approved input quotation clarification passed the lock/pothole cases. Playground response was rejected for neighborhood versus street_segment reference scope. Seven cumulative reviews, three embedding texts, US$0.098801 reserved; no further call or live write. Completed free prompt/validator contract audit and prepared bounded alignment/completion proposal; see specs/tasks/M3-grounding-pilot-report.md. Models, math and validation unchanged.

## 2026-11-17 � Approved technical continuation and grounded-output stop

Added cumulative 20-attempt continuation preserving all prior reservations and receipts. Diagnosed provider schema state complexity, simplified provider-only constraints while retaining strict validation, and obtained model output. The model copied a reference title as an aspect; strict input grounding rejected it. Four cumulative reviews, zero embeddings, US$0.055576 reserved. No further semantic prompt work or provider request; concrete next proposal in specs/tasks/M3-technical-continuation-report.md. No production/deployment/scoring changes.

## 2026-11-17 - Corrected pilot HTTP400 receipt and safe provider diagnostics

The authorized corrected run stopped on its first HTTP400, retaining both attempts andUS$0.027255 cumulative reservations with zero embeddings/database writes. Detailed provider error text was not retained; fixed that diagnostic gap offline with redacted bounded messages/field paths. Replaced the recorded null enum member with an anyOf null branch as a documented-subset compatibility candidate, without claiming confirmed cause or provider admission. Prepared bounded technical-continuation proposal under the originalUS$0.50; no third request is authorized. No model/math/threshold/production/deployment change. See specs/tasks/M3-corrected-pilot-report.md.

## 2026-11-17 - Grounded context schema and cumulative corrected-pilot guard

Author approved the context correction and one controlled rerun. Added shared structured enums, literal criterion provenance and U6 home/work/property guidance under a separate prompt/schema version; current unfinished drafts require the corrected contract while frozen completed replay/scoring stays unchanged. The corrected pilot carries the original receipt/reservation into its15-review/45-text/17-POST cumulative guard under the sameUS$0.50 total, with schema bytes included. Node168 passed/five optional skips; Python140 run/two skips; actual Check/Create/Join emulator parity passed before paid execution. No model/math/threshold/rules/deployment or historical-data change.

## 2026-11-17 - Bounded M3 pilot guard and first real-model result

Added and verified an exact-case, single-attempt provider adapter with durable request/text/cost reservations, source pins and private existing-loader launcher. Author approved theUS$0.50 pilot. Its first actual review failed strict property-kind validation and the run stopped without retries or embeddings. Reported497 input/285 output tokens imply approximatelyUS$0.000552;US$0.013081 remains reserved. Offline replay identifies additional home-anchor/topic-demographic issues. Prepared a concrete correction/cumulative-rerun proposal; no runtime fix or further paid call is authorized. Node161 passed/five optional skips; Python140 run/two skips. No app/model/math/rules/production change or deployment. See specs/tasks/M3-pilot-report.md.

## 2026-11-17 - M3 real-model evaluation proposal and free capacity preflight

Recorded PR41's explicit merge/main CI and prepared a pinned14-review/45-new-text pilot capped by a proposedUS$0.50 local reservation envelope; execution/credential-loader reuse still need approval. Verified exact cached input vectors and counted9,150 profile/vector keys without decoding profile properties. A real-SDK structural fixture exposed the single-request capacity limit for a three-reference9,150-member public; deployment remains gated on actual-population validation and a scoped storage solution. No provider/database request, profile import, app/model/math/rules change or deployment. See specs/tasks/M3-real-evaluation.md.

## 2026-11-16 - Versioned multi-reference Check/Create/Join integration

New Checks perform strict actual-context review and full-population A/B scoring, binding frozen references/aspects and input/day/population fingerprints to a checked draft. Create reuses that model without AI calls, verifies drift and atomically publishes the uncapped public after document/request capacity checks. Versioned Join uses frozen A sources; legacy issues/replays retain legacy behavior. The form accepts clarification answers, rejects stale results and shows actual member counts/scores. Full-public values and Python audits follow the same version. Node153 passed/five optional skips; Python136 run/two skips; isolated mr1/U10/D1 HTTP rehearsals passed. The author accepted the mocked local visual flow on 2026-11-16. Real-model quality and full-population performance/capacity validation remain pending before deployment. No production/provider/rules/docs/ changes. See specs/tasks/M3-app-integration.md.

## 2026-11-16 - Two-phase A/B public formation

Implemented author-defined inclusive direct-affectedness cohort A and unconditional eligible-relative cohort B in the isolated JS/Python core. A receives no X; B receives the largest full addition that does not exceed its source A direct relevance, with equality accepted and no partial cap. All A/B are retained without top100 truncation; B never propagates. Updated normative docs and boundary/cross-language tests. App wiring, live data and provider usage unchanged.

## 2026-11-16 - Pure multi-reference math core

Implemented isolated JS/Python PD-9 arithmetic and source-preserving directed relationship inputs, with cross-language ranking/member/public tests. Reviewed references require evidence and exclusion reasons; paired scores, max geography and one education floor preserve the adopted math. Node137 passed/four skips; Python131 run/two skips. Final X boundary is pending the author's strict-reject vs capped-gap clarification; no app integration, provider call or data change.

## 2026-11-16 - Long reference chains trigger context review

Applied author-approved PD-9 amendment: >3 raw references triggers internal context review, with clarification/splitting only when substantive findings require it. Clear issues may pass unchanged. Defined raw chain vs reviewed set J and alpha normalization; prohibited arbitrary truncation or100-way automatic blends. Updated protocol/guide/spec/skill and labelled measured cardinality results as historical. Runtime and .30/.05 settings unchanged; no new provider calls.

## 2026-11-16 - Bounded ten-text embedding experiment

On author proceed, embedded the ten reviewed inputs once: one request/ten texts, no retries, estimated484 input tokens and no provider usage count. The .05 chain gives nine100-chains including clear zoning/workplace inputs; lowering to.02 still admits vague/compound cardinality passes. Added recorded vectors/receipt/offline replay and the resulting context-policy gate. No threshold, runtime or database changes.

## 2026-11-16 - Offline reference-selection calibration

Evaluated the unchanged .30/.05 chain on ten saved D1 cases plus standby: nine singleton chains and zoning100-chain. Added reproducible offline vectors/ranks/sensitivity, explicit coverage limitations, direct-affectedness proposal and runtime integration plan. Prepared ten follow-up texts without embedding them. Provider calls/texts and production writes remain zero; accepted data/code unchanged.

## 2026-11-16 - Multi-reference math and affected-person social relevance

Replaced the fixed-five proposal with PD-9's reference chain, normalized similarities, paired D/S/X, maximum geography, education evidence before one floor and one-public ISR. Social relevance follows affected people's recorded outgoing relations without recursion. Updated the Analyzer, relevance, expertise, user guide, component specs, roadmap and skill; corrected CBC exponent direction and worked arithmetic with explicit intended/runtime distinctions. Runtime code, example numeric anchors/vectors, data and historical acceptance results are unchanged. Implementation/calibration and unresolved mappings remain explicit gates.

## 2026-11-15 - M3 Analyzer audit and guardrail proposal

After D1 acceptance #35 merged as 3c25ef7, audited existing retrieval, normalization, fallback, server drafts and logging. Proposed Step 4A type/range/context validation and publication gates. Offline evidence identifies 100 distinct categories across 100 anchors and three taxonomy discrepancies. Curated type mapping, strict ranges, failure behavior and staged-call policy await author approval; no runtime implementation, database write or provider request.

## 2026-11-15 - D1 live whole-cycle verified

Recorded the requested final To Do screenshot and read-only canonical server result: 28 counted votes, zero exclusions, 31.142 ISR and three creator-assigned tasks. Final independent checker validates 606 member records with no problems; frozen-plan replay writes zero. Disclosed author-run 27-profile helper plus decisive creator UI method, actual usage metadata and component deployment identities. Updated acceptance evidence, presenter status and next M3 specification gate. Documentation only; no agent production write, deployment or provider call.

## 2026-11-15 - Author Finish support verified

Verified the author's final helper preparation: 27 Finish supporters mirrored across two documents, creator absent, phase unchanged, valid option quorum and zero-write replay. Creator's UI closure/server result/task review is next. Documentation only; no agent production write or AI request.

## 2026-11-15 - Live creator option vote and quorum verified

Verified the creator's UI vote: 28 counted, zero excluded, 31.142 ISR and passing quorum. Finish-support preview passed with zero writes/two proposed documents; final stored winner/tasks remain pending. Documentation only; no agent production write or AI request.

## 2026-11-15 - Author option votes prepared and verified

Verified the author's 27 synthetic option votes using canonical tally: zero exclusions, 30.142 ISR, creator absent, still below quorum. Saved-plan repeat preview writes zero. Creator's normal UI vote is next. Documentation only; no agent production write or AI request.

## 2026-11-15 - Live creator Start Voting accepted

Recorded creator's normal UI phase transition; verified Voting pair/deadline, cleared management maps and zero option votes. Saved-plan option-votes preview passed with zero writes. Author option-vote preparation is next; no agent live mutation or AI request.

## 2026-11-15 - Author Start Voting support prepared and verified

Recorded author's first coalition apply and read-only verification: 27 selected supports/30.142 ISR, creator absent, phase unchanged; repeat preview writes zero. Creator's normal UI action is next. Documentation only; no agent production write or model request.

## 2026-11-15 - Coalition helper merged and saved plan revalidated

Merged PR #37 as `a64cb08` on explicit author instruction; refreshed clean wt-main and revalidated the existing live plan read-only (27 synthetic actors, one proposed document, zero writes). Reconciled draft acceptance #35 with main, preserving both histories; no additional runtime/frontend/rules changes or agent live mutation. Next step is the author's guarded start-support apply.

## 2026-11-15 - D1 bounded author-run coalition helper

Added dry-run-first frozen-plan support/vote preparation for up to 27 other synthetic members, preserving the creator's decisive UI actions. Transactional drift/conflict checks, idempotent stages, durable receipts and explicit targets protect the rehearsal. Exact Python CLI plus actual creator transaction code on an isolated copy completed 28 votes to canonical winner/three creator tasks. Required Node/Python suites pass; no agent production write, model call, deployment, runtime/rules or dependency change.

## 2026-11-14 - D1 live options verified and coalition prepared read-only

Verified author discussion message, two reviewed repair options and six creator-assigned steps. Calculated the synthetic management coalition from current stored weights: 31.142 of 101.002 ISR, with creator's final support needed to cross 30%. Requested author choice of rehearsal method before any support/vote/phase writes. Documentation only; no additional AI request or agent production mutation.

## 2026-11-14 - U11 deployment and D1 live Join accepted

Verified author hosting-only U11 deployment against all 14 files; author numeric-profile adoption and explicit Join succeeded. Public grew to 101 with one Join event and coherent maps; independent post-Join verification covers 606 members with zero differences. Recorded remaining live discussion/options/vote/task gate; no additional AI request is needed for that cycle. Documentation only; no agent production writes or deployments.

## 2026-11-14 - U11 merged; D1 acceptance documentation reconciled

Author explicitly instructed merge PR #36; profile-search fix merged as `db26dba`. Reconciled draft live-acceptance PR #35 with main; only CHANGES/HANDOFF conflicted and both histories are retained. Runtime matches the reviewed fix; no additional code/data changes or model requests. Clean `wt-main` is ready for the author's hosting-only deploy; live Join remains paused until that deployment is verified.

## 2026-11-14 - U11 exact-ID and full-name profile search

Fixed profile adoption search discarding exact numeric IDs through its name filter and omitting specific full names after common-first-name query limits. Added bounded full-name prefixes, numeric/string uid lookup and a clearer field placeholder while retaining other filters and adoption behavior. Actual-handler regressions and masked emulator queries pass; Node 119 passed/three optional skips, Python 120 run/two optional skips. Main.js CRLF/final CR retained. No agent deployment, production write or provider call.

## 2026-11-14 - D1 live duplicate acceptance

Recorded author acceptance of exact-title blocking/Open/member status and genuine paraphrase matching on live. Verified a fixed synthetic nonmember read-only for the next explicit Join test. Thirteen successful Check pairs accounted of fifteen approved; live AC5 remains in progress. Documentation only; no agent production write or provider call.

## 2026-11-14 - D1 live seed and flagship checkpoint

Recorded author deployment/live seed and normal flagship creation/member-list acceptance. Fresh backup recovery verified all 25,000 documents; deployed source/Hosting matched exactly. Seed: ten scenarios/505 members, zero differences, zero-change rerun. Post-flagship checker: 605 members, zero differences. Live duplicate/Join and full vote/task cycle remain pending. Documentation/aggregate evidence only; no agent production write or provider call.

## 2026-11-14 - Recovery fix reconciled for D1 rollout

D1 plan #33 and implementation #34 merged (`2048912`, `9b9ce79`) on explicit author instructions; main CI passed. Reconciled recovery PR #28 with main, preserving binary signed-zero writes and independent typed verification. Only CHANGES/HANDOFF conflicted; both histories are retained. D1 runtime, content and accepted snapshots are unchanged. Added the D1 author runbook with separate live journal, fresh backup/recovery, exact release/blob checks, functions/hosting-only deploy and bounded seeding/AC5 gates. Read-only live inventory/dry plan passed (276 archive roots, zero writes/requests). Node 110 passed; Python 120 run; two optional skips each; all six isolated recovery tests passed. Fresh private backup and live writes remain author steps; no new provider calls.

## 2026-11-14 - D1 plan merged and implementation reconciled

Merged plan PR #33 on explicit author instruction (`2048912`). Retargeted implementation PR #34 onto main and incorporated the plan merge without conflicts or application/data changes. Preserved the accepted emulator and frozen snapshots. Required suites and final-head CI checked before presenting #34 for its separate merge authorization; live AC5 remains pending.

## 2026-11-14 - D1 emulator acceptance and restored demo

Recorded author acceptance of the winning tasks and completed disposable separate-creation UI checks with stored AI replay (zero additional provider calls). Restored and independently checked the accepted demo: 606 members, zero differences, no disposable test issues. Preserved a named completed snapshot with hashes. Emulator AC1-AC4 complete; live AC5 pending. Documentation/evidence only; no application changes, merge, deployment or production write.

## 2026-11-14 - D1 weighted vote to winning tasks

Completed the guided emulator cycle: author/synthetic option votes, canonical subthreshold Finish Voting fixture preparation, final normal UI confirmation, server tally and three tasks assigned to Christine. Locksmith won with 31.117 ISR; 28 counted votes, no exclusions. Independent checker: 606 members, zero differences. No source/formula changes, extra AI calls or production mutations. Final human task review and remaining acceptance cases are pending.

## 2026-11-14 - D1 guided Start Voting rehearsal

Author added both decision options and discussion message. Synthetic coalition support through the normal UI crossed 30% and moved the flagship into Voting with deadline 21.11.2026. Zero option votes cast; independent checker still reports 606 members and zero differences. Extended canonical geographic/domain metadata rendering to Voting/To Do and metadata popups; browser verified 40m/30m. Required Node/Python suites pass. No AI requests, production writes or deploys.

## 2026-11-14 - D1 real seed, snapshot and browser verification

Seeded ten reviewed scenarios on final P2/A4 emulator data, archived 276 old topic roots without deleting history, and independently validated 505 members with zero differences. Completed rerun wrote/spent zero; named snapshot imported and checked independently. Browser created a normal flagship and verified exact-title blocking, paraphrase/Open, and nonmember Join from 100 to 101; post-Join checker validated 606 members with zero differences. Corrected chat geographic/domain display to use canonical issue fields, plus runtime/CLI response-contract fixes. Actual budgets reached: 15 Check pairs and two place lookups; ten content requests used. Human full-cycle acceptance remains pending; draft PR #34, no live writes/deploy/secret copying.

## 2026-11-14 - D1 real generation and runtime repair

Author authorized the existing key loader in memory. Generated and reviewed all ten scenarios with ten text requests (6,694 reported total tokens) and one reverse street lookup; recorded editorial corrections without extra requests. Emulator dry plan preserved 276 legacy topic roots. Initial Check hit an unloaded local function (zero model dispatches); fixed Firebase discovery dependency setup and added an emulator-only memory-secret bridge that refuses unknown secrets. Node 109 passed/two optional skips; Python 119 run/two existing skips. Full real seed, snapshot and manual acceptance remain in progress. No production mutation or secret file copying.

## 2026-11-14 - D1 seed/presenter tooling and guarded emulator verification

Added one-time stored content preparation, durable single-writer seed/check journals, original-history fingerprints, current-state transactional tally, race-safe standby promotion and normal flagship registration. Retired task mocks and fixed phase/cache exclusions, preserving original registration time/text through voting transitions. Added actual SDK request-ceiling transport tests, dummy private-loader tests, and complete mocked-AI real-handler emulator seed/recovery/race checks. Node 108 passed/two optional skips; Python 119 run/two existing skips; explicit D1/U10 emulator scenarios passed. Real content, final-population seed, snapshot and manual cycle remain pending key-loader authorization. No paid calls or live data changes.

## 2026-11-14 - D1 implementation in progress

Added explicit archived lifecycle exclusions, retired hard-coded task mocks, and implemented current-state transactional tally plus guarded demo seed/check foundations. Author approved D1 refinement; inventory is read-only. Emulator integration and complete D1 acceptance are still in progress; no paid generation or production mutation.

## 2026-11-14 - U10 live acceptance and D1 refinement

Recorded author deployment/live Check acceptance and independent read-only hosting/endpoint checks. Imported the original approved D1 scenario plan and proposed archive/standby, U10 rehearsal, durable retry manifest and first-pass usage refinements for review. Original ten subjects and decisions retained; no application code, data mutation or API generation.

## 2026-11-13 - U10 main integration

Author authorized merge of PR #32. Retargeted directly to main, including the approved proposal documentation. Preserved accepted source, tests and browser evidence; deployment remains the author's step.

## 2026-11-13 - U10 active title uniqueness and one Create action

Require unique active titles (case/whitespace normalized), including across locations and beyond the shortlist. Recheck atomically at Create; closed titles may be reused. Remove Continue and enable Create once any required explanation is entered. Node/Python and revised emulator tests passed; author accepted the revised UI; separate creation independently verified read-only on the emulator.

## 2026-11-13 — U10 similar active issues and explicit joining

Approved similar-issue Check flow with Open/member status, explicit discussion-phase Join beyond the initial 100-member cap, and explained separate creation. Recheck/Create and membership writes are transactional; completed creation retries return their original result. Reuse compatible issue vectors and show legacy semantic-coverage limits. Added recorded eight-text calibration and real-handler emulator regressions. Updated U10, data model, relevance and handoff. Author browser acceptance passed duplicate Check and explicit Join to 101; remaining browser cases are pending. No deployment, live writes or rules changes.


## Similar active issues proposal (2026-11-13)

- Recorded the author's requested Check behavior in U10, grounded in the Request Guide. Proposed matching, Open/Join actions, explicit distinct-issue continuation, concurrency checks and acceptance cases. Joining-cap and voting-phase policies remain decisions for review.

## U9 member preview and list (2026-11-13)

- Check exposes the projected capped public size alongside its existing 25-person sample. The badge displays the public size and the preview labels the sample. Create's existing 100-member cap is retained.
- Moved the existing values calculation helper to shared scope, fixing the detail popup's out-of-scope call. Render cached member rows and ISR scores immediately while existing metadata reads run. Dismissed popups stay closed when reads finish.
- Node 100 passed, Python 111 run with two optional skips. Synthetic browser regression verified stalled reads, dismissal and completed 100-row rendering. Full live acceptance follows author deployment.

## Firestore recovery rehearsal (2026-11-12)

- Added offline validation and a restore command for the R0 backup format. It creates documents only on an empty dedicated emulator, verifies each path and typed field, and reports aggregate counts. Rehearsed the November 7 pre-migration backup successfully: 24,783 documents in nine manifest entries.
- Added [the repeatable recovery procedure](specs/LIVE-ROLLOUT.md#2-backup-and-recovery-prerequisite-author), [evidence and format limits](specs/tasks/M1-firestore-recovery.md), regression tests and an independent SDK fixture. The author takes and verifies a fresh backup at rollout.

## Agent workflow (2026-11-12)

- Codex proceeds through approved work and routine verification. The author handles material decisions, human acceptance, development model switches, merge authorization and live operations.

## Integrated release and live runbook (2026-11-12)

- P1 #25, P2 #23, A4 #20, U6 #21, U8 #22 and A5 #24 are merged following explicit author instructions. Main `47e835a` is tagged `isr-mvp-rc-2026-11-12`; main CI passes. Reconciled the approved development-plan documentation with that release; executable code/data/rules in this PR are identical to main.
- On the actual release: Node 98 passed; Python 105 run, 104 passed and one optional skip. Exported/restarted the emulator on main, verified all 9,150 profile / 20,245 skill vectors and canonical E/ISR for two migrated publics/50 members, replayed A5's locality regression and checked profile/map flows read-only. Named snapshot on A: 8 files / 550,379,033 bytes, SHA-256 verified. Full evidence: `specs/tasks/INTEGRATED-release-2026-11-12.md`.
- Added `specs/LIVE-ROLLOUT.md` with checked PowerShell commands, explicit live target/environment clearing, author-only migrations/deploys, report paths and acceptance gates. Read-only live P1 preflight: 8,803 updates proposed, 0 deletes, 0 pending/changed inputs; one incomplete profile retained, 37 packs. No live writes or model calls.
- Recovery prerequisite remains open: the repository backs up typed JSONL but has no general restore utility. A recovery procedure/rehearsal must be established before live apply. No deployment, new rules edit, production mutation or fresh paid AI request was performed.

## Development plan: milestones and remaining work (2026-11-12)

- At the author's request, added the overall/detailed development plan; the author approved its execution order on 2026-11-12. It covers integration, live rollout, the approved D1 scenarios, later guardrails/access/Contribution/pilot stages, estimates and model choices.
- Updated the approved plan to mark M0 complete, record the integrated checkpoint and expose the recovery gate before M1. Historical task reports/roadmap remain dated evidence. Later task-specific decisions, explicit merge instructions and author-only live actions remain in force.

## A5: integrate after U8 reaches main (2026-11-12)

- Author explicitly instructed `merge PR 22`; U8 merged as `996e7b8`, after P1/P2/A4/U6. Retargeted A5 #24 from U8 to main and reconciled that main under the approved development plan.
- Only CHANGES and the index conflicted. Retained all task histories and one current A4 index row. A5 guard/prompt/normalization/Create validation, frontend, dependencies, rules, A4 scripts and captured fixture remain unchanged from accepted head `0ff325b`; imported P1/P2 source/data match main.
- Combined verification: Node 98 passed; Python 105 run, 104 passed and one existing optional skip. The saved captured-result replay and p4 endpoint acceptance remain applicable; no fresh paid/model/geocoder call or data write. CI is checked on the pushed head before explicit `merge PR 24`. Integrated release verification and the author-led live rollout follow.

## U8: integrate after U6 reaches main (2026-11-12)

- Author explicitly instructed `merge PR 21`; U6 merged as `6b6ae7a`, after P1/P2/A4. Retargeted U8 #22 from U6 to main and reconciled that main into the U8 branch under the approved plan.
- Only CHANGES and the specification index conflicted; retained all task records. Map/frontend/backend source, dependency versions, existing rules and A4 migrations are unchanged from accepted U8 head `0eddbc6`; imported P1/P2 migration artifacts match main.
- Combined verification: Node 91 passed; Python 105 run, 104 passed and one existing optional skip. Saved AC2 evidence remains applicable to the unchanged map bytes. No new browser/data writes, AI/Nominatim calls, deploy or live operation. AC3 remains after the author's coordinated hosting deploy; CI is checked on the pushed head before explicit `merge PR 22`.

## U6: integrate after A4 reaches main (2026-11-12)

- Author explicitly instructed `merge PR 20`; A4 merged as `76c50c8`, after P1 #25 and P2 #23. Retargeted U6 #21 from A4 to main and reconciled that main into the U6 branch under the approved development plan.
- Only CHANGES conflicted; retained U6 and all merged task records. Application/frontend/AI/location/geocoder source, dependency versions, rules and A4 migrations are unchanged from the tested U6 head `7bbfd45`; imported P1/P2 migration sources and datasets remain identical to main.
- Combined verification: Node 88 passed; Python 105 run, 104 passed and one existing optional skip. Existing U6 AC2-AC5 browser/API/export evidence remains applicable. No fresh model/Nominatim requests, database writes, deploy or live operation. CI is checked on the pushed head before explicit `merge PR 21`.

## A4: integrate the merged P1/P2 migrations (2026-11-12)

- P2 PR #23 merged as `a17d5cd` after the author's explicit instruction; P1 PR #25 is already in main. Reconciled that main into A4 PR #20 under the approved development plan.
- Only CHANGES, HANDOFF and the specification index conflicted. Retained all P1/P2/A4 records. No A4 application code, models, dependencies, migration scripts, generated examples or rules changed in this reconciliation; imported P1/P2 source/data remain identical to main.
- Combined tests: Node 57 passed; Python 105 run, 104 passed and one existing optional skip. Key-free read-only emulator recheck: all 9,150 people current, 20,245 skill hash keys, 0 texts/requests needed; phase C has 0 placeholder publics, updates, new vectors or requests. Existing saved AC5/AC6 evidence covers vector values and canonical scores. No migration apply, re-embedding, API usage, deploy or live write is performed. Phase D/AC8 remain the author's coordinated rollout.

## P2: reconcile with the merged profile repairs (2026-11-12)

- Author approved the development plan (PR #26). Reconciled main `6d252c2` (P1 PR #25) into P2 PR #23; only CHANGES and the handoff needed conflict resolution. Both tasks' reports and generated records are retained.
- P2 migration code, committed plan and GeoJSON artifacts are unchanged; application code, dependency versions, formulas and vectors are unchanged. P2's accepted building behavior still depends on the A5 code release (PR #24).
- Combined verification: Node 47 passed; Python 84 run, 83 passed and one existing optional skip. Read-only dry runs: P2 done 9,150, to write/held/problems 0; P1 profiles 9,150, updates/deletes/pending 0. No migration apply, generation, paid AI calls, deploy, rules edit or live write is part of this reconciliation.

## P1: repair the synthetic profiles (2026-11-12 review; emulator applied 2026-11-11)

Spec: `specs/tasks/P1-profile-review.md`; approved by the author on 2026-11-10. The existing migration and its committed output are ready for review.

- Structured 11,057 work-experience entries for 5,097 people into the existing role, specialization, years and own-work description fields. Skill IDs/types are retained; generated years total no more than age minus 16. Graduation ages follow education level, future entries are marked in progress, and job education reflects the highest completed education. Deleted the broken `users/None` stub. Features, activity times and unused fields were kept as decided.
- `scripts/migrate_p1.py` is dry-run by default, guards live access, holds changed inputs, resumes generation and rebuilds existing `user_packs` on apply. Committed `p1w2` records provide identical texts for emulator and live; `scripts/audit_profiles.py` reports the repairs. No app/scoring source or vectors changed in P1.
- Original emulator apply: 8,803 updates and one deletion; no packs existed. Read-only recheck after P2/A4: 9,150 profiles, 0 updates/deletes/pending/changed inputs. All 20,245 skill IDs exactly match the original export and current A4 hash keys. See `specs/tasks/P1-review-report.md` and the original migration/audit reports.
- Validation: Node 47 passed; Python 70 run, 69 passed and one existing optional skip, including 18 mocked P1 tests. Original generation: 526 logged calls (520 successes, six failed), 868,733 prompt and 869,733 output tokens; $0 on the then-free tier, about $1.52 at recorded paid rates. This review made no model requests or database writes.
- Remaining: author backup and live AC4 apply/audit, coordinated with P2, A4/U6/U8/A5 and A4 re-embedding. Nothing deployed or written to live by this PR.

## P2: homes in real buildings, and property for the synthetic people (2026-11-11)

Spec: `specs/tasks/P2-homes-and-property.md` (approved 2026-11-10, with the author's additions). Data only, with no app code change. Runs after P1.

### What changed
- **New script** `scripts/migrate_p2.py` (dry run by default; `--make-plan` once; `--apply`). The plan is made once from the original people and stored in `scripts/p2_generated/plan.json` with each person's source hash, so a second run changes nothing and a person whose data differs (live against the emulator) is held.
- **Homes:**
  - **Estates:** the 8 current estate points are the estates' centres. Apartment blocks are 60 m apart along a row and 70 m between rows; townhouses stand in rows of 8 houses 8 m apart, with rows 32 m apart; private houses are 30 m apart.
  - **The move:** every home moves to its building's point (address and unit kept; `building` added).
  - **Andim:** its 45 families get city houses around the Andim point, with fictional addresses.
- **Objects:**
  - **In apartment blocks:** shops, pharmacies, cafés and salons on an apartment estate's point move to a block's ground floor.
  - **Out of the estates:** other objects inside an estate move just outside (20-300 m), with fictional addresses.
  - **New names:** the 63 numbered objects are renamed ("School 3" -> "Riverside School"; the typos "Phatmacy" and "Kindergarden" are gone).
  - **Workers:** everyone who works at an object follows it.
- **Property entries** (`type: "property"`, kinds as in A3), by fixed rules from age, household, home and work. Children own nothing:
  - flats 2,948, of which 267 are rented out by landlords;
  - houses 1,882;
  - garages 381, in 3 cooperatives;
  - garden plots 503, in 3 gardens;
  - commercial units 78.
- **Tests:** `tests/test_migrate_p2.py` (14).

### Checks
- Unit tests on the refreshed P2 branch: Node 47 passed; Python 66 run, 65 passed and one skipped (14 P2 tests).
- **Emulator** (2026-11-11, after P1): 9,150 people written, and a second run wrote 0. Every home is on its building's point (1,226 buildings); no numbered name is left; the property is as planned; the distance rules hold.
- **AC3 passed:** profile and geotag map show the h5 building point and flat/garage property; selecting the garage uses its stored coordinates. Dry run remains 9,150 done, 0 to write/held/problems.
- **AC4 passed after A5 PR #24:** original building failure (4,941 candidates, including 3,908 unrelated distant owners) is resolved by the approved residential-scope guard. Captured replay and fresh p4 Check give 1,033 local/property-linked candidates; garage inclusion remains (displayed 25/25 owners). Original evidence retained in `specs/tasks/P2-acceptance-report.md`. A5 must be merged/deployed with the coordinated code release; no P2 data rerun was needed.
- Two model/embedding calls, 16,436 prompt / 2,059 output tokens and about 121 estimated embedding tokens; approximately $0.0072 at the recorded rates. Emulator drafts/logs exported; no live changes. P2 PR is ready for review with A5 as a code-deployment dependency.

### Author's steps after merging
1. On live, after P1's live apply and a backup: `python scripts/migrate_p2.py --project project-a3d59130-5adf-4677-9e2 --i-know-this-is-live --apply`, from `C:\isr-mvp` on main. It uses the committed plan and rebuilds `user_packs`.
2. The agent then checks live read-only.

## A5: keep local residential issues tied to their location (2026-11-12)

Spec: `specs/tasks/A5-local-residential-scope.md`, author's approved P2 locality-fix plan.

- Unit/building parameters remove generic flat/house ownership filters before logging, showing and storing the effective rules. The prompt is p4. Actual affected-property owners still qualify through their property point; explicit place matches, garage/other kinds and broader ownership scopes retain existing behavior.
- Create rejects an older offending draft with 409 requesting a new Check, rather than silently changing its checked public. Existing issues/scores and D/G arithmetic are untouched.
- Node 98 passed; Python 73 run, 72 passed and one skipped. Captured P2 replay and fresh p4 Check reduce building candidates from 4,941 to 1,033, with all 3,908 unrelated-owner bypasses removed. Garage inclusion remains (1,391 candidates, displayed 25/25 verified owners).
- Two text/two embedding calls: 16,632 prompt / 2,030 output tokens, about 121 estimated embedding tokens; about $0.00722. Export saved, preview left running. Evidence: `specs/tasks/A5-emulator-report.md`.
- Merge/deploy this fix with the coordinated A4/U6/U8 release before claiming P2 locality on live. No deployment or live writes performed.

## U8: the map uses OpenStreetMap tiles (2026-11-11; local verification complete)

Spec: `specs/tasks/U8-map-tiles.md` (author: option a). Merged after U6.

### What changed
- **The tiles:** the map's tiles come from `tile.openstreetmap.org` under the OSMF tile usage policy, with the credit "© OpenStreetMap contributors". Before, they came from Google's own tile servers without a key or account, which Google's terms do not allow.
- **One setting:** the URL and the credit live in one constant (`MAP_TILES` in `prototype/js/main.js`). The same credit covers U6's place search.
- **Dead code removed:** the Google Maps JavaScript API branches never ran, because the page never loaded that library.

### Checks
- Unit tests after merging verified U6: Node 91 passed; Python 73 run, 72 passed and one skipped. Includes three map-tile checks and adapted U6 browser tests.
- Full local emulator: editable map 18/18 tile images and read-only view 12/12 loaded from OpenStreetMap; credit visible. Profile places, map clicks and pin dragging work; read-only point stays fixed. Resource audit found no Google Maps hosts or google.com/subdomains. No console errors/warnings. See `specs/tasks/U8-emulator-report.md`.
- No database writes or AI/Nominatim calls. Preview left running for the author. AC3 remains after the author's hosting deploy.

### Author's steps after merging
1. Deploy hosting with U6: `firebase deploy --only functions,hosting --project project-a3d59130-5adf-4677-9e2`, from the clean detached `wt-main` checkout, in the coordinated A4/U6/U8 deployment recorded in HANDOFF.
2. The agent then checks live read-only (AC3).

## U6: the issue's point comes from its description (2026-11-11; emulator checks complete)

Spec: `specs/tasks/U6-issue-location.md` (author: "U6 approved"; "keep the server lookup in U6"). Merged after A4.

### What changed
- **The Analyzer** (prompt `p3`) says where the issue is: `location_reference` {anchor: home | work | property | named_place | none, place}. The keyword rules give the same field without the model.
- **Check** turns it into a point (`functions/location.js`):
  - home, work or property -> the creator's profile place;
  - a named place -> the place lookup near the creator's home;
  - no place -> the creator's home;
  - a pin the creator moved -> that pin.

  The fallbacks are the home, or the browser's point when the profile has no home. The public is formed around that point.
- **The place lookup** (`functions/geocode.js`) follows OpenStreetMap's Nominatim usage policy:
  - it sends only the place name, with our own User-Agent;
  - it sends at most 1 request a second per instance;
  - it caches answers for 30 days in `geocode_cache`;
  - the switch `config/geocoding` {enabled} can turn it off without a deploy;
  - it credits "© OpenStreetMap contributors".
- **The draft and Create:** the draft keeps the point, its source, a label and the Analyzer's reference. Create uses the draft's point; a different body point gets 409 "The location changed after the check: check again". The issue stores `location_source` and `location_reference`.
- **The browser:**
  - the form starts at the creator's home, not the Basel centre;
  - after Check it shows the point and its label (for example "your home (from the description)");
  - moving the pin marks it as the creator's, and Create waits for a new Check;
  - the map and the search box credit OpenStreetMap;
  - the search box obeys the switch.
- **Fixed on the way:** a drag, a map click or a profile place changed a copy of the point that Check never read, so only the search box moved an issue.

### Checks
- **Unit tests:** Node 88 passed after merging A4/main; Python 73 run, 72 passed and one skipped.
- **Browser on the emulator's data (no Check):** the home at start, pin moves, the credit and the switch, as in the spec's status log.
- **AC2-AC5 passed on the emulator:** four location sources; pin move invalidates Check and recheck restores Create; forged location rejected with 409; valid Create uses its draft point; all ten Analyzer logs record location_reference. Four Nominatim lookups total, cache reuse, switch off and OpenStreetMap credit verified. Ten text/embedding calls used 81,465 prompt and 10,588 output tokens plus approximately 342 embedding tokens; approximately $0.0363 at the recorded paid rates. Full evidence: `specs/tasks/U6-emulator-report.md`.
- **Saved:** final export completed with exit 0; re-import verified the final test state. Emulator stopped, main checkout restored. No live changes.

### Author's steps after merging (coordinated with A4 and U8, as in HANDOFF)
1. Deploy functions and hosting: `firebase deploy --only functions,hosting --project project-a3d59130-5adf-4677-9e2`, from the clean detached `wt-main` checkout.
2. Optional: create `config/geocoding` with `enabled: true` in the console. Without the document the lookup is on; `enabled: false` turns it off.

## A4: working AI, roadmap stage 1 (2026-11-11; emulator phases A-C complete)

Spec: `specs/tasks/A4-working-ai.md` (approved 2026-11-10; paid-tier billing approved 2026-11-11).

### What changed
- **Models in one place:** `functions/ai-config.js` holds:
  - the text model `gemini-3.1-flash-lite`;
  - the embedding model `gemini-embedding-001` (768 dimensions);
  - temperature 0 and a fixed seed;
  - the versions `p2` (prompt) and `t1` (template);
  - the task types, and k = 5 examples.

  The Python scripts read the same file (`scripts/ai_config.py`). The SDK is `@google/genai` 2.31, replacing `@google/generative-ai`.
- **The key** is the Firebase secret `GEMINI_API_KEY`, used by the three HTTPS functions. Locally it lives in `functions/.secret.local`, which is gitignored. It is never printed or logged.
- **Check:**
  - it embeds the issue text (`{title}. {description}`) first; without a vector it refuses with 503 "AI unavailable", and no random vector is used anywhere;
  - the Analyzer gets the 5 nearest of the 100 calibrated examples (`functions/data/analyzer_examples.json`, built by `functions/tools/build_examples.js`);
  - without a key or on an error, the keyword rules answer, labelled as the fallback.
- **Create** reuses the draft's vector and writes `issue_vectors/{id}` and an `ai` field on the issue.
- **Logs:** `analyzer_logs` gets one document per Analyzer call: input, model, versions, examples, raw and normalised output, tokens. The rules make it server-only.
- **The people:** `scripts/embed_people.py` embeds every profile and skill again with template `t1` (`scripts/embedding_templates.py`). It paces API use, resumes, and skips people whose vectors are current; the author approved paid billing to complete the population.
- **The A1b publics:** `scripts/migrate_a4.py` replaces the expertise placeholder with real E and the ISR, from the issue vector.
- **The browser:** the Check window says which model derived the parameters, or shows the fallback label or the server's error.

### Checks
- **Unit tests after merging main:** Node 57 passed; Python 73 run, 72 passed and one skipped.
- **Emulator with the free-tier key:**
  - AC2: 5 issues, each checked twice; every call used the model; the parameters were identical in both runs.
  - AC3: the vectors were bit-identical; Create reused the draft's vector.
  - AC4: without a key, the refusal and the label.
  - 11 Analyzer calls used about 99,400 tokens: about $0.04 at the paid rate, $0 on the free tier.
- **Saved emulator completion (2026-11-11):**
  - AC5: all 9,150 profile and 20,245 skill vectors current, finite, 768-dimensional and unit length; zero stale people on a second run. The approved task-type comparison is recorded in the spec.
  - Resumed 7,112 people: 22,751 texts, 229 requests (one retry), 833,512 estimated tokens (about $0.13 at the recorded paid rate). Median pair cosine 0.810 for this run, versus 0.913 before.
  - AC6: two publics, 50 members, four topic maps and two issue vectors (56 writes). All 50 E and ISR results independently match `functions/isr.js`; maps match; a second migration does nothing. Browser uid 37 sees ISR 1.84 (Chess club) and 0.84 (shelter website).
  - Phase C preview and apply used two requests total, two issue texts each, 230 estimated tokens. AC7: approximately $0.13 additional embedding usage; approximately $0.33 cumulative paid estimate including earlier lost/repeated runs. Tokens are estimated; actual retry billing is unknown.
  - Final export at 18:34 UTC (20:34 Kyiv), with Java heap 8 GB; imported again and the completed state verified. No live changes.

### Author's steps after merging (phase D), after P1 is applied on live
1. Set the secret: `firebase functions:secrets:set GEMINI_API_KEY --project project-a3d59130-5adf-4677-9e2` (paste the key when asked).
2. Deploy from the clean detached `wt-main` checkout, together with U6/U8 as ordered in HANDOFF: `firebase deploy --only functions,hosting,firestore:rules --project project-a3d59130-5adf-4677-9e2`.
3. Embed the people on live: `python scripts/embed_people.py --project project-a3d59130-5adf-4677-9e2 --i-know-this-is-live --apply` (about 300 requests and 30 minutes; it resumes if stopped).
4. Replace the placeholders: `python scripts/migrate_a4.py --project project-a3d59130-5adf-4677-9e2 --i-know-this-is-live --apply`.
5. The agent then checks live read-only (AC8).

## U7: the page is not cached for an hour after a deploy (2026-11-10)

Spec: `specs/tasks/U7-page-cache.md` (author: "1+2").

### What changed
- **Hosting** sends `Cache-Control: no-cache` for every response, through one rule (`"source": "**"`) that replaces U5's rule for scripts and styles. Before, the page itself was cached for an hour, so a browser could combine an old page with new scripts after a deploy.
- **Cost (measured on live):** a full load is 137 KB compressed; U7 adds the page and the logo, about 45 KB, to what U5 already sends on every load. The free hosting transfer covers about 2,600 full loads a day.

### Checks
- Unit tests: Node 47 (2 new in `functions/test/page_cache.test.js`; U5's test adapted).
- The local hosting server ignores `headers`, so the headers are checked on live after the deploy.

### Author's steps after merging
1. Deploy hosting from a checkout of main, on its own or together with A4 or U6: `firebase deploy --only hosting --project project-a3d59130-5adf-4677-9e2`.
2. The agent then checks the live headers (AC2).

### Live (2026-11-11)
- Hosting was deployed by the author. AC2 passed: every response checked carries `Cache-Control: no-cache`, and the files equal main.

## U5: Esc closes only the top window; the geotag button stops downloading every profile (2026-11-10)

Spec: `specs/tasks/U5-esc-and-geotag.md` (author: decisions 1 a, 3 a; decision 2 split).

### What changed
- **Esc:** one Esc handler for the page (`prototype/js/esc-order.js`, used by `main.js`) closes only the topmost open window: the geotag map, the values window, the login window, the option/Deadline/Relevance/ISR window, then the section window. The tour still closes itself.
- **The new-issue form:** with a title, a description or a Check result, Esc asks "Discard this new issue?" instead of throwing the form away.
- **The geotag button** opens the map at once. It no longer downloads every profile (about 20 MB on each click) to show the distance to the nearest person.
- **Hosting:** scripts and styles are served with `Cache-Control: no-cache`, so a browser picks up a new deploy on its next load.
- Next, after A4: the Analyzer derives the issue's location from the description ("in our house" -> the creator's home).

### Checks
- Unit tests: Node 45 (5 new, `functions/test/esc_geotag.test.js`; they fail on the code before the change). Python unchanged.
- Emulator: AC1-AC3 as in the spec's status log.

### Author's steps after merging
1. Deploy hosting (no functions, no rules): `firebase deploy --only hosting --project project-a3d59130-5adf-4677-9e2`.

## A1b: an expertise placeholder for publics without E and ISR (2026-11-09)

Spec: `specs/tasks/A1b-expertise-placeholder.md` (author: option b).

### What changed
- **New script** `scripts/migrate_a1b.py` (data only; dry run by default). It applies to every ad-hoc public where no member has E or ISR: the app-created publics from before A1.
  - Each member gets `expertise_score` 0.0 with `expertise_source: "no_issue_vector"`.
  - The ISR is computed with the A1 formula from R, this E (normalised to 1.0 for everyone) and the contribution placeholder. It is written as `createIssue` writes it.
  - The topic's maps are rewritten from the member values.
  - Stage 1 replaces the placeholder with real E.
- **Why a placeholder:** E needs the issue vector, which no topic has, and the embedding model is retired.
- **Tests:** `tests/test_migrate_a1b.py` (4).

### Checks
- **Unit tests:** Python 52 (4 new).
- **Emulator:**
  - 2 publics, 50 members, 54 documents written (report `specs/tasks/A1b-migration-report.md`); the second run changed nothing.
  - Every stored ISR equals `functions/isr.js`.
  - The browser shows the ISR instead of "N/A".
- **Live dry run (read-only):** 3 publics, 150 members, 6 topic documents; none left alone.

### Author's steps after merging
1. Apply on live:

   ```
   python scripts/migrate_a1b.py --project project-a3d59130-5adf-4677-9e2 --i-know-this-is-live --apply --report specs/tasks/A1b-migration-report-live.md
   ```

2. Run it again without `--apply`, with `--report "$env:TEMP1b-check.md"` so the committed reports stay as they are. It should list 0 publics.
3. No deploy is needed.

### Live (2026-11-09)
- Merged as PR 13. Applied by the author: 156 documents (150 members of 3 publics, 6 topic documents); report `specs/tasks/A1b-migration-report-live.md`; the dry run afterwards found nothing to change.
- Checked (read-only): all 3,195 live members have E and ISR; the placeholder ISRs equal the A1 formula; the maps equal the members.

## U4: the Voting view keeps its own messages (2026-11-09)

Spec: `specs/tasks/U4-voting-view-messages.md` (author: "fix the Voting bug").

### What changed
- **Fix:** the Voting view now declares its message state (`let currentMessagesRaw = null;`), as the Chat and ToDo views do. (`prototype/js/main.js`)
- **Before:** the name was an implicit global. Each voting topic's first render failed with "currentMessagesRaw is not defined", and the next voting topic briefly showed the previous topic's messages.
- **Test:** `functions/test/topic_views.test.js` checks that the three views declare it before use.

### Checks
- **Unit tests:** Node 40 (1 new; it fails before the fix).
- **Emulator:** opening voting issues 179 and then 187 logs no error, leaves no global, and shows each issue's own messages.

### Author's steps after merging
- Deploy hosting with the next deploy (`firebase deploy --only hosting --project project-a3d59130-5adf-4677-9e2`).

### Live (2026-11-09)
- Merged as PR 12 and deployed; opening a voting issue on live logs no error.

## U3: sort buttons for an issue's messages; dashboard order (2026-11-09)

Spec: `specs/tasks/U3-message-sorting.md` (approved 2026-11-09 with the author's changes).

### What changed
- **Message sort buttons:** the message list of the Chat, Voting and ToDo views has the buttons **date, ISR, R, E**.
  - Date shows newest first; ISR, R and E show the highest first. Pressing the active button again reverses the order (the arrow shows ↓ or ↑).
  - Messages whose author has no value go last.
  - The description stays on top.
  - The choice is kept while the page is open, for every topic. (`prototype/js/main.js`)
- **Values on each message:** each author's line shows their values in this ad-hoc public on the right, for example `0.93 R 22 E 2.05` (ISR, R in percent, E; "N/A" when missing). They are read from the public's member documents, the A1 source. (`main.js`, `prototype/styles.css`)
- **Dashboard order:**
  - The summary strip reads "Discussions · Active votes · To Do".
  - The cards are ordered Chat, Voting, To Do; Voting keeps the wider column.
  - The tour text follows the new order. (`main.js`, `prototype/index.html`, `styles.css`)
- **Test:** `functions/test/message_sort.test.js` runs the sort comparator taken from `main.js` and checks the views, the value format and the order of the strip and the cards.

### Checks
- **Unit tests:** Node 39 (4 new), Python 48.
- **Emulator, in the browser:**
  - In a chat, a voting issue and a ToDo issue (25-27 messages each), every order (date, ISR, R, E, reversed) equals a script's order from the member documents.
  - The choice survives a new message and carries over to the next topic.
  - "N/A" shows for authors without values.
  - The strip and the cards are in the new order.

### Findings (not changed)
- The Voting view reads `currentMessagesRaw` without declaring it, so its first render fails until the messages arrive, and the next voting topic can briefly show the previous topic's messages (predates U3).
- The members of the 2 app-created publics of June 2026 (and, on live, of the R0 smoke-test public) have no E or ISR. Computing them is a separate task, waiting for the author's choice (spec, decision 6).

### Author's steps after merging
1. Deploy hosting: `firebase deploy --only hosting --project project-a3d59130-5adf-4677-9e2`.
2. Check on live with Ctrl+F5 or a new incognito window (the browser keeps `styles.css` and `main.js` for up to an hour):
   - the buttons and the values in one topic;
   - the order of the strip and the cards.

### Live (2026-11-09)
- Merged as PR 11 (values without the asterisk) and deployed. Checked on live: the buttons, the values and ISR sorting in voting issue 16; the strip and card order.

## U2: the Voting and ToDo lists show all of a member's issues (2026-11-09)

Spec: `specs/tasks/U2-voting-todo-list-limit.md` (approved 2026-11-09: decision 1 b, "delete Issues", test yes).

### What changed
- **Before:** the Voting and ToDo lists only looked at the 30 newest issues of the whole collection. On the emulator, 51 of the 77 voting issues and 1 of the 3 ToDo issues never appeared for anyone; 114 of the 299 members with a voting issue saw none of theirs.
- **Now:** they read only the member's issues, by document id (at most 30 ids per query). The ids are the member's topics that the Chat list already computes on every change of a discussion, so a topic the member joins or creates appears without a reload. The order of the old query is kept for the dashboard previews and ties. (`prototype/js/main.js`)
- **Summary strip:** "Issues" removed; "To Do" shows the ToDo count instead of the voting count. (`main.js`, `prototype/index.html`)
- **Test:** `functions/test/member_issues.test.js` fails if an issues query gets a `.limit(` again.

### Checks
- **Unit tests:** Node 35 (3 new), Python 48.
- **Emulator, in the browser** as Cynthia Gray, user 1, Sara Lara and Karen Chavez: every Voting and ToDo count equals a script's count with the same membership rules (user 1: 77 voting, 3 ToDo); issue 16 and ToDo issue 91 now appear; joining and leaving a topic updates the list without a reload; no console errors.
- **Testing incident:** the first browser run used the live database (the page was opened without `?emulator=1`). It only read; the page's one automatic write (the Chat list's last-message "self-healing") had nothing to heal, which the 2026-11-07 backup and a read-only count on live confirm. Details in the spec's status log.

### Findings (not changed)
- An issue's `created_at` is a server Timestamp when `createIssue` writes it and ISO text everywhere else; Start Voting and the deadline run overwrite it with the time voting started.

### Author's steps after merging
1. Deploy hosting: `firebase deploy --only hosting --project project-a3d59130-5adf-4677-9e2`.
2. Check on live (Ctrl+F5 or a new incognito window): as Cynthia Gray, issue 16 is in the Voting list; the strip has no "Issues".

### Live (2026-11-09)
- Merged as PR 10 and deployed. Checked on live: Cynthia Gray's Voting list shows issue 16.

## L1: deadlines and the public's management decisions (2026-11-09)

Branch `l1-deadlines`. Spec: `specs/tasks/L1-deadlines-and-management-decisions.md` (approved 2026-11-09; decision 3 corrected to 1 option).

### What changed
- **Shared rules** `functions/lifecycle.js` (Node and browser; `prototype/js/lifecycle.js` is a byte-identical copy, and `npm run sync:isr` now copies both modules):
  - management decisions execute at at least 30 % of the public's ISR pool (was more than 10 %);
  - the voted share at the deadline uses the A1 tally, so voters without an ISR are not counted;
  - deadline outcomes; dates are calendar days in Europe/Zurich.

  Checked on `tests/fixtures/lifecycle_cases.json` by Node and by the Python port in `scripts/migrate_l1.py`.
- **Deadline window** (browser):
  - the 30 % rule; a press that would carry out an action asks first, and declining stores nothing;
  - Start Voting needs at least 1 option; Finish Voting is offered only when the vote would pass (at least 30 % voted and a winner);
  - a topic canceled at its deadline offers only "Reactivate (+1 week)" (30 %);
  - the window shows, and +1 Week extends, the deadline of the current phase (the issue's in Voting), written to both documents;
  - the three invented options ("Proceed with proposed fix", ...) are gone.
- **Real date**: the browser's "today" is no longer frozen at 2026-06-01 / 2026-06-05. Lists show "Deadline passed" for topics waiting for the daily run, and the browser no longer moves expired chats itself.
- **Daily deadline run** `closeExpiredTopics` (2nd gen, 00:30 Europe/Zurich, europe-central2):
  - a chat moves to voting with at least 1 option (deadline today + 7) and is canceled otherwise;
  - a voting issue moves to ToDo with at least 30 % voted and a winner (the A1 trigger stores the result), gets 7 more days on a tie, and is canceled otherwise;
  - canceled = `inactive` with `cancel_reason: "deadline"`; every change appends a `lifecycle` entry to both documents.

  The core is in `functions/deadlines.js`; `functions/tools/close_expired.js` runs it once against the emulator.
- **createIssue**: every new chat gets a deadline, the creator's date or today + 1 month, on the issue and the discussion. The create form shows the default instead of "Ongoing".
- **Migration** `scripts/migrate_l1.py`:
  - prolongs every chat and voting deadline that is missing or earlier than the new date (default today + 1 month);
  - gives seeded discussions of voting and ToDo topics their phase status (`Voting`, `approved`), so voting topics leave the Chat list;
  - previews the first deadline run.

### Checks
- **Unit tests:** Node 32 (8 new), Python 48 (7 new).
- **Emulator migration:** 269 documents; the second run changed nothing.
- **Deadline run** on 5 prepared topics: every outcome as specified, and the A1 trigger stored the result of the topic that moved to ToDo. The second run changed nothing.
- **Browser:** AC3 passed. Details in the spec's status log.

### Findings (not changed)
- The Voting and ToDo lists only consider the 30 newest issues (`main.js`, `.limit(30)`), so a member's voting issue can be missing from their list (seen on the emulator).
- With today's test data, the first run after the migration date cancels every chat (none has an option) and every voting issue (none has 30 % voted). Proposing options and voting first avoids that, and so does prolonging again.

### Live (2026-11-09)
- Merged as PR 9. Migration applied by the author before the deploy: 269 documents; report `specs/tasks/L1-migration-report-live.md`; second dry run clean. Every chat and voting deadline is now 2026-12-09.
- Deployed by the author: functions and hosting (live files equal main). `closeExpiredTopics` runs daily at 00:30 Europe/Zurich (europe-central2, Cloud Scheduler job enabled).
- Browser check (read-only): the lists show the new deadlines; the Deadline window shows the 30 % rule; Start Voting and Finish Voting are disabled with their reasons.
- Press test (author): a press below 30 % was stored without a question; a second press withdrew it.
- First nightly run (2026-11-10, 00:30 Europe/Zurich): "checked 3, changed 0", no errors. The 3 are already decided topics with old deadlines (issues 57 and 182, one inactive discussion).
- The live preview for 2026-12-10: 113 chats canceled (no options), 1 chat to voting, 76 voting issues canceled (9 below 30 % voted, 67 without votes).

### Author's steps after merging (order matters)
1. **Migration first:**

   ```
   python scripts/migrate_l1.py --project project-a3d59130-5adf-4677-9e2 --i-know-this-is-live
   ```

   That is the dry run. Then run it again with `--apply --report specs/tasks/L1-migration-report-live.md`, then the dry run again (no changes). The live voting issues have deadlines in June 2026. If the deadline run is deployed before the migration, its first run (00:30) cancels them all.
2. **Then deploy:** `firebase deploy --only "functions,hosting" --project project-a3d59130-5adf-4677-9e2`. This creates `closeExpiredTopics`; the CLI may ask to enable Cloud Scheduler.
3. **Smoke test** in a new incognito window:
   - the Deadline window shows 30 % and asks before carrying an action out;
   - the lists show the new deadlines;
   - the next morning, the function log shows the run (`firebase functions:log --only closeExpiredTopics`).

## A1 v2 (roadmap stage 2): one ISR, computed on the server (2026-11-08)

Branch `a1-one-isr`. Spec: `specs/tasks/A1-canonical-isr.md` (v2). Decisions: author 2026-11-08, as recommended.

### What changed
- **Shared module** `functions/isr.js` (Node and browser): relevance, age at registration, age floor, E from skill vectors, normalisation by the mean (all equal or all zero -> 1.0; mean <= 0 with unequal values -> error), the Contribution placeholder (C-hat = 1.0, `contribution_source: "constant"`), the member ISR, and the vote tally (voters without an ISR excluded; a tie or no counted votes gives no winner). `prototype/js/isr.js` is a byte-identical copy (`npm run sync:isr`, checked by a test). Python port `scripts/isr_core.py`; both are checked on `tests/fixtures/isr_cases.json`.
- **createIssue** now computes E (education and work-experience skills, CBC table, the Analyzer's CBC adjustment, age at the server's registration time) and the member ISR with the issue's aggregation weights, writes the full breakdown into each member document, and writes `relevance_scores` / `isr_scores` maps on the issue and the discussion equal to the member values (no floors, members only). Without a birthDate no age floor is applied and a warning is logged.
- **Trigger** `onIssueStatusChange` (2nd gen, region europe-central2, the database's region): when an issue becomes `approved`, it stores `options[].score`, `winning_option_index`, a `tally` record (counted, excluded, note, ISR source) and creates `tasks` from the winning option's steps.
- **Browser**: every display and the live tally use the member ISR (`window.ISR.tally`); removed the 1.5 x relevance fallbacks and the invented values in the chat list (creator 0.85 / 1.28, participant 0.50 / 0.75); a vote from someone without an ISR for the public is not counted and the issue says so.
- **Migration** `scripts/migrate_a1.py`: rewrites the maps of every discussion and issue from the member documents and reports how tallies change. Emulator: 272 documents; the demo user "1" leaves 168 maps (not a member of those publics; visibility is unchanged because it comes from participants and membership); second run clean.
- `scripts/seed_emulator.py --skill-vectors` loads the 20,245 skill vectors into the emulator.

### Checks
- AC1, AC4, R7 and the migration: see the spec's status log (all passed; AC1 within 0.002 because A2/A3 stored rounded inputs).

### Findings (not changed)
- The three HTTPS functions run in us-central1, the database in europe-central2: every read crosses the Atlantic, which explains part of the slowness on live. Moving them changes the function URLs in the prototype; a separate task.
- E for new issues is mostly the age floor until stage 1, because the issue vector is random without a working AI model.

### Author's steps after merging
1. `firebase deploy --only "functions,hosting" --project project-a3d59130-5adf-4677-9e2` (creates the trigger in europe-central2; the CLI may ask to grant Eventarc roles).
2. `python scripts/migrate_a1.py --source firestore --project project-a3d59130-5adf-4677-9e2 --i-know-this-is-live` (dry run), then with `--apply --report specs/tasks/A1-migration-report-live.md`; then the dry run again (no changes).
3. Smoke test: list and card show the same ISR; a vote updates the tally; finishing a vote stores the result.

### Live (2026-11-09)
- Merged as PR 7. Deployed: the three HTTPS functions, the trigger `onIssueStatusChange` (europe-central2; the first attempt failed while Eventarc's permissions were still propagating, the retry worked) and hosting (live files equal main).
- Migration applied by the author: 273 documents; report `specs/tasks/A1-migration-report-live.md`; second dry run clean.
- Smoke test on issue 57: the vote was stored; "Finish Voting" moved the issue to `approved`; the trigger stored the option scores (1.488 / 2.457), the winner (option 2) and the tally record. Details in the spec's status log.
- Findings for the next spec: one member can pass the 10 % phase-move threshold alone in small publics; nothing happens when a voting deadline passes (76 of 77 voting issues on live are past their deadline); 189 of 193 chats have no deadline.

## U1: fixes from the R0 live smoke test (2026-11-08)

Branch `ui-smoke-fixes`. Spec: `specs/tasks/U1-smoke-test-fixes.md`. Both bugs predate A2/A3/R0.

- **Voting did not update after "Vote"**: the live listeners of the voting view and of a second detail view called `ensureTopicLocation`, defined inside `initRealTimeDashboardSync` and not visible to them, so every change of the issue or discussion threw a `ReferenceError` before the redraw (only new chat messages redrew the view). The function now sits at the top level of `main.js` (no logic change). Emulator: totals and selection update immediately on vote and re-vote.
- **Duplicate names in the step-owner lists** ("Propose option" and task step assignment): `participants[]` holds each id as text and as a number; the lists are now deduplicated by id.
- **Recorded for the paper, not changed**: for an issue without a stored location `ensureTopicLocation` invents one near Basel with μ/σ from a hash of the title, for display only (`main.js`, the function's body); this applies to the 112 seeded publics without a location.
- **Live**: merged as #5, hosting released 2026-11-08 17:06; verified by the author: voting updates immediately, each name once. Seen during the test and left for roadmap stage 2: the voting list shows the cached `isr_scores` (1.5 × floored relevance, e.g. 1.20) while the topic card shows the member ISR (e.g. 0.44); the vote tally uses the cached number (C-34).
- **Smoke test results (live, 2026-11-08)**: login by adopting a profile works; Check → Create works after the memory fix (100 members); proposing an option with cost, funding source and resources works; voting works but needed this fix to update immediately. Noted for the next UI task: Esc closes the whole new-issue window even while the geotag map is open; the geotag button downloads all profiles in the browser to show the nearest distance.

## R0: keep the live MVP alive, consolidate A2/A3 (2026-11-07)

Branch `r0-keep-alive` (from `a3-options-and-g-anchors`). Spec: `specs/tasks/R0-keep-alive.md`. Roadmap stage 0 (`specs/ROADMAP-demo.md`).

### What changed
- `firestore.rules`: client access open until **2027-06-30** (was 2026-12-31) for every collection except `issue_drafts`, which is closed to clients; the Cloud Functions (Admin SDK) still use it. A forged draft could otherwise have brought typed numbers into an issue.
- `scripts/check_rules_emulator.py`: 13 unauthenticated checks on the emulator (reads and writes allowed in the prototype collections, every `issue_drafts` access denied). All pass.
- `scripts/backup_firestore.py`: full read-only JSON backup of all collections and subcollections, with typed values (timestamps, GeoPoints, vectors, references), its own retries, `.part` files and `--resume`; refuses folders inside the repository.
- `.github/workflows/tests.yml`: Python (numpy) and Node 22 unit tests on every push and pull request. Green on GitHub for this branch.
- Runbook (spec §6) with `firebase deploy --dry-run` before the real deploy.

### Live backup (read-only, on the author's request)
- `A:\ISR\mvp\dbbackup6-11-07`, finished 2026-11-07 01:32 UTC: actions 1,188; discussions 192 (+1,694 messages); issues 80; microcommunities 192; microcommunity_members 3,099; user_packs 37; user_vectors 9,150; users 9,151; total 24,783 documents (all equal to the 2026-10-12 export).
- The first attempt stopped on `user_vectors` (a network timeout, then an `AttributeError` inside the Firestore client's own retry path, `query.py:282`). Its incomplete folder was removed; the script now pages 100 documents at a time, retries by itself (up to 7 times, back-off to 60 s) and can resume. The second run needed many retries on `user_vectors` and completed.
- A second backup is due right before the live migrations.

### Checks
- Dress rehearsal on the emulator (fresh seed with names): backup 23,558 documents; A2 dry run and apply (3,045 recomputed, 4 memberships removed); A3 dry run and apply (1,225 recomputed); both second runs change nothing, also A2 after A3.
- Prototype on the emulator under the new rules: discussions load, writes work, `issue_drafts` read is `permission-denied`; Check → Create still works through the functions.
- Functions load without emulator variables (exports `analyzeIssue`, `createIssue`, `checkIssue`). The `?emulator=1` switch only acts on localhost.
- Versions: firebase-tools 14.1.0, firebase-functions 6.6.0 (the emulator says outdated; not upgraded in R0), firebase-admin 12.7.0, @google/generative-ai 0.21.0 (old SDK; replaced in roadmap stage 1).

### Live runbook (2026-11-07/08)
- **Pull request** [SergiiPonomarchuk/isr-mvp#2](https://github.com/SergiiPonomarchuk/isr-mvp/pull/2), CI green, merged by the author (merge commit `f3f3bed`).
- **Pre-migration backup** (agent, read-only): `A:\ISR\mvp\dbbackup6-11-07-pre-migration`, 24,783 documents, same counts as the first backup.
- **Deploy** (author): `firebase deploy --dry-run` passed; it also enabled the Cloud Functions, Eventarc and Firebase Extensions APIs (Cloud Functions had been off, so no functions were live before). The real deploy released the rules and hosting, but the three functions failed to build: the build ran as the default Compute Engine account `607980677162-compute@developer.gserviceaccount.com`, which had no roles (the project is in an organization, which no longer grants that account rights automatically).
- **Fix** (author): granted that account `roles/cloudbuild.builds.builder` (build) and `roles/datastore.user` (the functions run as it and read Firestore); deleted the three functions left in state FAILED; redeployed. `analyzeIssue`, `checkIssue`, `createIssue` created (Node.js 22, 2nd gen, us-central1); an empty POST returns HTTP 400 (public, running). Container image cleanup policy: 1 day.
- **A2 live**: dry run (agent) identical to the `claude_export/` dry run; applied (author): 3,135 updates; second dry run: no changes. Report `specs/tasks/A2-migration-report-live.md`.
- **A3 live**: dry run (agent): 73 publics, 1,200 members; the app-written public `7P45rAMiYJILlWsiFeaW` was skipped because its 25 member docs store `user_id` as text while `users` stores numbers (the export had converted them, so the rehearsal did not show it). Applied (author): 1,200 updates; second dry run: 73 up to date, no changes. Report `specs/tasks/A3-migration-report-live.md`.
- **Follow-up** (branch `r0-followup`): both migrations now normalise member user ids at load (`norm_uid`); 2 new tests. A live dry run with the fix recomputes `7P45…` (25 members, nearest anchor home) with no change to G, relevance or ISR; applying it only adds `G_anchor_type`.
- **A3 for `7P45…`** (author, after #3): 25 updates, nearest anchor home, no change to G, relevance or ISR. Report `specs/tasks/A3-migration-report-live-2.md`.
- **Hosting was not live**: the first combined deploy uploaded the site but never released it (Firebase releases hosting only when the whole deploy succeeds); the live channel's last release was 2026-05-26 and served "Site Not Found". `firebase deploy --only hosting` released it. Runbook lesson: after a failed combined deploy, deploy hosting separately.
- **Smoke test**: login by adopting a profile works; **Check failed** with HTTP 500: "Memory limit of 256 MiB exceeded with 268 MiB used" (`checkIssue`). Live `user_vectors` documents hold every skill vector besides the profile vector; the emulator seed had profile vectors only and the emulator has no memory limit.
- **Fix** (branch `r0-memory-fix`): `checkIssue` and `createIssue` read only `uid` and `profile_vector` (`getAll` with `fieldMask`) and run with 512 MiB. Emulator check: same 123 members and S values. `firebase.json`: hosting ignores `scratch/**` (57 developer scripts had been published; no secrets in them).
- **Open**: merge, `firebase deploy --only "functions,hosting"`, then the smoke test again.

## A3: option fields, G anchors, places in D (2026-11-05)

Branch `a3-options-and-g-anchors` (from `a2-expertise-cleanup`). Spec: `specs/tasks/A3-options-and-g-anchors.md`. Decisions: PD-8; author answers of 2026-11-05.

### What changed

**Options** (`prototype/js/options.js` new, `main.js`, `index.html`).
- The "Propose Decision Option" form asks for Cost (stored in the as-built field `budget`), Funding source and Resources needed (a list of plain text), money first. These fields are option content: no score reads them, and numbers in them are fine.
- The form shows the issue's analysed needs (`resources_needed`, money first) read-only as guidance.
- Option cards, the option window and the voting view show cost, funding source and resources; older options show "not stated". The new texts are HTML-escaped.

**G** (`functions/geo.js` new). d is the distance to the nearest of home, work and property; the G formula and the μ + 3σ cutoff are unchanged. Used by `checkIssue`, `createIssue`, the map preview, the unused browser copy `relevance.js` and `relevance_evaluator.py` (path B keeps its own μ/σ rule). A user with any anchor is considered; one with none is excluded unless they are the creator or have a place match. Members get `G_anchor_type`.

**D** (`functions/demographics.js` new).
- The Analyzer's `demographic_rules` gets `places` (companies, organisations or properties the issue is about) and `property_kinds` (`flat`, `house`, `land`, `garage`, `commercial`, `other`). Derived like every parameter; cleaned on the server.
- A match on a `work` place name or a `property` entry (name or kind) is a cause to include: D = 1, and the distance cutoff and the `features` check do not drop the person. The age, employment and family checks still apply. Members get `D_match`.
- `features` is also matched against interests (names of `activity` skills). D stays pass/fail (soft D is PD-1, separate).
- Path B (`relevance_evaluator.py`) keeps its category heuristics; a place match gives D = 1.
- `users` are read with `skills` and `features` so interests can be matched.

### Tests

- `python -m unittest discover -s tests`: 31 OK, 1 skipped unless the pre-A3 file is supplied (shared D/G fixture; path B unchanged when home is nearest, also against a copy of the pre-A3 file; weight recovery, identifiability, recomputation).
- `cd functions && npm test`: 16 OK (shared fixture; G formula against the as-built code; option validation, escaping, "not stated", needs ordering).
- Emulator: a Check at the Argo Industry site gave G from `work` for all 25 previewed members. A proposed option with cost, funding source and two resources was stored and shown on the card and in the option window. The voting view was not checked in the browser (the pane was hidden); it uses the same tested display helper. For that test, `issues/179` in the emulator was overwritten with test data (emulator only).

### Existing publics: recomputed where possible (R16a, author decision 2026-11-05)

The stored G of current members cannot be reproduced from the stored data (`specs/tasks/A3-impact-report.md`). It was computed from discussion locations and `affection_distance` values written by seed scripts that are no longer stored. The author chose to recompute the publics whose issue has a stored location, μ and σ with the server formula, accepting that G changes for most of their members, not only through the new anchors.

`scripts/migrate_a3.py` (dry run by default; emulator only unless `--project … --i-know-this-is-live`; run after `migrate_a2.py`). Report: `specs/tasks/A3-migration-report.md`.
- Recomputed: 74 publics, 1,229 members (export; 1,225 on the emulator after A2). Unchanged: the 112 publics without a stored location, and 6 publics whose G weight cannot be recovered from the stored values (109, 140, 142, 150, 162, 48).
- Relevance weights: from the issue for 8 publics, recovered (non-negative, sum 1, reproducing the stored relevance within 0.002, G weight unique) for 66.
- Nearest anchor: home 1,083, work 146, property 0.
- G changed for 1,125 members: 981 with home nearest (replacing the non-reproducible stored G) and 144 through a work anchor.
- Relevance changed for 1,124 members: median −0.160, 5% −0.700, 95% +0.700, mean |change| 0.404. Nobody falls to 0.15 or below. Membership is unchanged.
- ISR changed for all 1,179 members with ISR: median −0.125, mean |change| 0.284.
- Not changed: the cached `relevance_scores` / `isr_scores` maps on discussions and issues (tally numbers, A1); D, S and X.
- Emulator: applied after A2; a second run finds all 74 publics up to date and changes nothing.

### Author's steps (not done by the agent)
1. After the A2 live migration: `python scripts/migrate_a3.py --source firestore --project project-a3d59130-5adf-4677-9e2 --i-know-this-is-live` (dry run), then the same with `--apply`.
2. Deploy the functions and the prototype (no Firestore rules change).

### Not changed
- No places or property kinds exist in the data yet, and there is no profile flow to register property. Without a Gemini key the fallback derives empty `places`, so the place rule is exercised by the tests only.
- D for `features` stays pass/fail; `users.features` is empty for everyone.

## A2: Expertise clean-up, read-only parameters, data migration (2026-11-04)

Branch `a2-expertise-cleanup` (from `docs/specs-restructure`). Spec: `specs/tasks/A2-expertise-cleanup.md`. Decision: PD-8 (supersedes PD-2).

### What changed

**Expertise.** E = max(min(age, 30)/30, Σ education cos^CBC × P) + Σ experience cos × P. No resources part, no weights, no contemporary importance, no age penalty. The age is taken at the issue's registration moment and is not stored. Reference implementation: `scripts/expertise.py` (education and experience arithmetic ported unchanged from `scratch/backfill_expertise.py`; `activity` skills no longer count).

**Nobody types a number.**
- `functions/ai-helper.js`: the prompt, the normaliser and the keyword fallbacks no longer produce expertise weights, `contemporary_importance`, `age_penalty_threshold` or resource reasoning; those fields are stripped even if the model returns them. `resources_needed` (money included) stays: it describes what the issue needs and feeds the options. The prompt accepts a clarification of the context.
- `functions/params.js` (new): what the server trusts. The browser sends only text (title, description, location, submitter, clarification).
- `checkIssue`: derives all parameters on the server and stores them as a draft in the new server-only collection `issue_drafts`. The old `recalculate: true` path, which took μ, σ and every weight from the browser, is gone.
- `createIssue`: reads every number from the draft (`draftId`); refuses a missing (400), foreign (403), unknown (404) or stale draft (409, title or description changed after Check). Drafts are single-use. Accepts the deadline text (`ends`).
- `createIssue` used `admin.firestore.FieldValue` / `GeoPoint`, which are undefined in the functions emulator runtime; it now imports them from `firebase-admin/firestore`. The endpoint had not been called by the UI before.
- UI (`prototype/js/modals.js`, `main.js`, `index.html`): the relevance, ISR and expertise windows show the derived values read-only with the AI reasoning. The number inputs (relevance weights, ISR weights, expertise weights, minimum years) are gone, and μ / 3σ on the map are read-only. One text field "Clarify the context" and a "Derive again" button replace them. The expertise window shows education and experience without weights, and what the issue needs "for the options, not anyone's weight".
- The browser no longer derives parameters (the local keyword fallback in `main.js` is removed) and no longer writes new issues to Firestore itself: Create calls `createIssue`. Without the server, nothing can be checked or published.
- `prototype/js/main.js`: opt-in switch `?emulator=1` (localhost only) to use the Firestore emulator.

**`birthDate` required.** `seed_db.py` refuses profiles without a valid `YYYY-MM-DD` date and names the uids.

**Tooling.** `firebase.json`: Firestore emulator on port 8080. `scripts/seed_emulator.py` loads `claude_export/` into the emulator (refuses without `FIRESTORE_EMULATOR_HOST`). `scripts/migrate_a2.py`: dry run by default, emulator only unless `--project … --i-know-this-is-live`.

### Data (emulator only; the live project is unchanged)

Report: `specs/tasks/A2-migration-report.md`.
- 3,045 members recomputed. `resources_expertise` deleted from all of them; it was > 0 for 886.
- Education part raised to the age floor: 1,923 members.
- E higher for 1,559 and lower for 622 members (by more than 0.001).
- ISR changed by more than 0.001 for 2,948 members. Median change 0; 90% of changes within ±0.133; extremes −0.593 and +0.412; mean |change| 0.057.
- Expertise-weight fields deleted from 80 issues and 2 discussions.
- 4 memberships removed (author decision): users 9119 (publics 90, 172) and 9124 (91, 97) were born in 2025, after those issues were registered. Their docs, their entries in the discussion maps and 1 from each `member_count` were removed.
- Skipped: 2 app-created publics (`7P45rAMiYJILlWsiFeaW`, `muhSxCg3KQCiyon46dua`, 50 members) that never had Expertise or ISR.
- A second run after `--apply` changes nothing.

### Deviations from the spec

1. **The migration uses the stored education and experience parts, not the vectors.** The issue vectors the parts came from are no longer stored (EMBEDDINGS.md fact 12). Both parts are unchanged under A2, so E is recomputed exactly. AC1 was therefore checked as a consistency check: the stored values are reproduced from the stored parts (E max error 0.001, ISR 0.0008).
2. **ISR weights are recovered from the stored values.** The discussions no longer carry the weights the backfill used. Each of the 190 publics matches exactly one of the three as-built triples: (0.4, 0.3, 0.3) × 133, (0.4, 0.2, 0.4) × 49, (0.5, 0.2, 0.3) × 8, as in IF l.100. This keeps the author's decision to use the weights as built.
3. **`discussions.isr_scores` is not recomputed.** It is the vote-tally number (1.5 × floored relevance, IF l.101), which belongs to A1. Only the entries of the 4 removed memberships are deleted from it.
4. **Approved additions:** the `issue_drafts` collection and draft-based `createIssue`; removal of members born after the issue's registration; `npm test` (`node --test`) in `functions/`.
5. **Not in the spec but required for AC6:** the `FieldValue`/`GeoPoint` import fix and the `?emulator=1` switch.

### Known gaps left as they are (not fixed by A2)

- The ISR weights of 190 of 192 seeded publics are the old keyword-rule triples, not Analyzer-derived weights. The docs now say there is no fallback (C-21); replacing them needs the Analyzer task.
- The backfill never applied experience recency decay; A2 keeps the as-built arithmetic.
- Without a Gemini key the server uses keyword rules, which ignore the clarification text. With a key the clarification goes into the prompt.
- `createIssue` forms a public of up to 100 members while Check previews 25 (C-08, as built).
- The live project still has the old fields until the author runs the migration there.

### Tests

- `python -m unittest discover -s tests`: 16 tests, OK (age, floor, docs worked examples, activity skills excluded, CBC, idempotence, weight recovery).
- `cd functions && npm test`: 7 tests, OK (no obsolete fields in AI output; body numbers never reach the parameters; draft checks; clarification).
- Emulator, end to end: Check → read-only windows → "Derive again" (clarification stored with the draft) → Create. The issue carries the draft's numbers. A forged request with μ = 9999 and other weights still produced μ = 40 and the derived weights. Missing draft, changed text and draft reuse are refused.

### Author's steps (not done by the agent)

1. Fresh export: `python export_live_db.py`, then a dry run against it.
2. Live run: `python scripts/migrate_a2.py --source firestore --project project-a3d59130-5adf-4677-9e2 --i-know-this-is-live --apply`. The live Firestore must have the same 4 memberships and 0 members without `birthDate`; the script stops otherwise.
3. Deploy the functions and the prototype (no Firestore rules change).

## Historical recovery-branch records

## Live rollout verification (2026-11-13)

- Author applied P1/P2 and deployed the approved code. Read-only checks verify the profiles, homes, 37 packs, active functions, Gemini bindings, Hosting files and rules. The embedding migration remains the next author step. Current counts and evidence paths are in the handoff.
- Recorded the author's preference for the simplest, lowest-cost sufficient development model.

## Preserve signed zero during Firestore recovery (2026-11-12)

- The disposable emulator's JSON write endpoint changed a stored negative zero to positive zero in the fresh live backup rehearsal. Recovery now sends binary Firestore writes to the same loopback emulator and independently verifies the returned fields with the original exact comparison.
- Extended the independent SDK fixture with signed doubles in a nested array and map. The archived data and the application release are unchanged.
