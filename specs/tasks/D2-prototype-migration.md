# Proposed migration to one ISR interface

**Status — Stage 7 accepted. Local cutover and sandbox recovery rehearsed.**

Read the [integration audit](D2-prototype-integration-audit.md) for the evidence and source locations. The goal is one application experience implemented from the original UI, with separate deployments and databases. Only the sandbox is in scope. This plan preserves the original prototype as the reference for layout, interactions and established calculations. It does not create an empty normal environment or migrate any data between projects.

## What a visitor should experience

1. Open the sandbox, sign in and find an available synthetic profile using the tested picker and Bilim map. Sign-in still uses the local emulator during development.
2. Adopt the profile and land on the original dashboard. Keep its summary strip, cards, navigation, quick tour, modals, shortcuts, date settings and visual language. The original Chat, Voting, To Do, Actions, Values and Profile screens remain the destinations.
3. Read the adopted person's authorized history. Recognize an original decision separately from an active sandbox round. Take actions using the same controls as the prototype where the sandbox supports the operation. A missing operation must never fall through to a legacy endpoint.
4. Release or change the profile without carrying over drafts, unread counts, subscriptions or cached private data. The next visitor inherits the synthetic history. Real visitor attribution remains restricted to the moderator.

## Proposed implementation sequence

Each stage is a separate reviewable change with a stop point. Maintain the current sandbox preview until the last acceptance gate. No stage requires the normal project. No provider call or live deployment is included.

### 1. Preserve the UI and prove isolation first

**Approved scope.** Capture a reference inventory and desktop/mobile screenshots from an offline, network-blocked copy of the original interface using deterministic synthetic fixtures. Record content, order, empty states, section navigation, dialog stacking, sorting, keyboard behavior and the selected-person header. Keep HTML structure, CSS, renderers and pure logic as the source of truth. Do not edit the older detached preview.

Build a disposable sandbox-only package of those assets. Use a trusted entry point that selects the sandbox before loading Firebase or service-dependent code. Gate initialization of legacy listeners, registration, automatic repair, endpoints and third-party scripts. Bundle or explicitly allow required static resources without transmitting profile data. Keep the current sandbox sign-in and picker as the pre-adoption boundary. The first proof uses fixtures and read-only browser flows. No replacement of the active preview, new commands, new database writes or editing of normal mode.

**Pass when** both viewport comparisons retain the original dashboard and navigation, one initialization runs, and connection logs prove the package cannot reach legacy config, Firestore, legacy Functions, analytics, map tiles, geocoding or AI. Test missing mode, wrong project, wrong origin, an existing Firebase app, fixture query parameters and unavailable emulator services. Each must stop before an unintended request. Preserve the existing tests and require a review of visible differences.

### 2. Connect identity and read-only dashboard data

Reuse the existing sandbox sign-in and lease operations. Convert profile reads, membership discovery, topic summaries, action history and detail queries to explicit server responses. Begin with the current sandbox refresh behavior. Preserve the original dashboard's presentation and interaction semantics, including member counts, sorting and the distinction between active votes and personal pending ballots.

| Reader | Minimum response | Explicit exclusions |
|---|---|---|
| Session and picker | Server-confirmed adopted ID, synthetic display name, current lease and expiry, or eligible paged search results | No whole roster, raw geography or pre-adoption profile details |
| Profile and Values | Approved self fields, available narrative, taxonomy version and coverage, known/null distinction | No credentials, generated scores, raw embeddings or prior visitor data |
| Dashboard | Authorized topic ID, source ID, historic or sandbox origin, phase, title, deadline/closure, last permitted activity, selection and task counts | No whole collection listeners or private votes of other people |
| Discussion and public | Bounded pages, ID namespace, parent reference, timestamp, synthetic author, original and sandbox marks separately, available R/E/C and ISR provenance | No unrestricted member lookup, write-on-read or private audit fields |
| Voting and To Do | Options and steps if known, current selection, eligibility, support, turnout, revision, frozen result, tasks and responsible member | No reinterpretation of old results as current votes |
| Actions | Grouped records by default, original action IDs, detail fields and marks. Keep flat records separately sourced. | No container rows, silent history union or automatic Contribution scoring |

Test a profile with no memberships, one with many memberships, grouped and flat actions, text-only and absent Values, a discussion without an issue, an imported round and a new follow-up. Cross-check counts and phase labels against filtered server results. Clear the entire view on lease expiry, sign-out or account switch, including pending callbacks. Never rely on tab storage as authorization.

### 3. Restore freshness and complete discussion interactions

Keep the original subscription behavior at the UI boundary. Start with bounded server refreshes on focus, actions and explicit refresh. Compare update latency and read volume on two simultaneous sessions before choosing a background refresh interval or an authenticated event channel. Do not open client Firestore access. Stop refreshes on release, hidden pages and session changes. Reject out-of-order responses. Test pagination, scroll and unsent replies. Use scoped read cursors with a documented first-visit default.

Connect post, reply, reactions, closure and owner moderation to the original discussion controls. Preserve imported message ordering and parent links, including missing or paged parents. Show archived marks distinctly. Re-run the race, reply, reaction, removal and stale-session tests, including browser markup safety and private audit isolation.

### 4. Connect proposals, governance and ballots

Start with public-preserving follow-ups and existing rounds. Reuse option validation, support calculations, voting display and confirmations. Add structured proposal, resource and step storage in the isolated visitor layer. Extend the command set for unsupported management actions only with reviewed behavior. Imported 115 chats retain manual closure. Original issues never transition on account of a visitor overlay.

Test below, exactly at and above the 30% thresholds, absent support, no options, ties, late ballots, double submissions, a replacement visitor, cancellation of a confirmation and frozen results. Preserve the distinction between management support and turnout. Recheck lease, membership, revision, digest and eligibility in the same transaction as the attributed operation.

### 5. Connect the complete task lifecycle

Use the original board and interactions with stable task identities. Verify creation from structured approved steps exactly once. Keep manual task creation for existing label-only winners. Port transfer, progress, completion and reopening first, then original subtask, result, cancellation, restore, comments, reply and reaction operations. Keep manual and automatic creation from duplicating work. Reopening a task leaves the winner unchanged. Test assignee changes across sessions, moderator limits and dependent history.

### 6. Restore the remaining feature families with separate approvals

- **Profile and Values changes.** Add versioned visitor edits with private attribution and a reversible overlay. Retain the original description and vector views. Check taxonomy order and source version. Keep the independent Free regeneration pipeline and its unapproved outputs outside this migration.
- **Independent issue creation and join.** Reuse MR1 Check, matching, scoring, preview, server-held draft and duplicate checks. Validate profile and issue vector compatibility. Work with fictional geography, mocked providers and sandbox-only data first. Resolve missing issue vectors and eligibility explicitly. Reuse the original UI for the independent path. No implicit access to normal data, AI keys, logs or caches.
- **Contribution.** Reconcile action provenance, closure, eligibility and reviewed assessment inputs before computing new scores. Validate all 145 item positions and preserve the shared non-null rule. Compare replayed outcomes before any prospective voting change. No retroactive score or result edits.
- **Moderation and reset.** Plan date filtering and restricted exports, corrections to dependent operations, restoration and retention separately. Do not hard-delete records to reverse a later user's valid work.

These are independent work packages. Stage 1 approval grants none of them.

### 7. Accept the result and retire duplicate screens

Run the [PR155 browser journey](../../scripts/verify_sandbox_journey.js) against the integrated edition with updated selectors, plus a transport test through the actual sandbox Auth and Functions emulators. Keep tests that use synthetic authentication clearly distinguished. Compare desktop/mobile screenshots with stage 1 and measure queries, first load and refresh times against the baseline. Require zero unauthorized requests, zero duplicate submissions and zero changes to imported paths, versions and typed data. Check all 24,953 seed documents independently of visitor additions. Run the repository's Node and Python suites and inspect the staged diff for unrelated paths.

The existing preview remains a fallback until the author accepts the integrated experience. Revert a failed rehearsal by discarding its disposable package and data. For a later approved local cutover, retain the prior package and a verified sandbox-only checkpoint. Roll back the UI independently of history. Never overwrite later visitor activity from a checkpoint. Public deployment, real OAuth configuration, broader rules and normal-mode implementation require separate decisions.

## Approval history

The author approved **stage 1 only** to establish the original UI reference and isolated package. The later open decisions are the two action sources, presentation of unavailable or sample information, and which remaining legacy actions should be exposed first. No decision on scoring, paid services, public hosting or normal-mode activation is needed for stage 1.

## Audit verification log

PR155 merged at bc69788. Source inventory and offline archive checks completed. On the unchanged application baseline, Node passed 481 with seven skipped and Python ran 439 with four skipped. The audit change is documentation only. The proposed integration, browser comparison and combined workflow have not been implemented or tested.

## Stage 1 implementation record

The author clarified that all existing profiles and both sets of actions
belong to the synthetic sandbox. No real user records are present in that
dataset. Keep the two historical formats distinct pending reconciliation.
Future real visitor attribution remains private. Do not use the historical
prototype dataset to populate normal mode.

Approved plan. Compose the original interface with deterministic local fixtures
on 127.0.0.1:5028. Retain the sandbox sign-in and picker boundary in simulation.
Use no Firebase SDK, project credentials, remote assets or database services.
Compare the standalone package against an offline original-page control on
desktop and mobile. Keep 5018 running independently. Stop before Stage 2.

## Stage 1 verification and review

PR156 merged at d6a1e36. The standalone Node server in `scripts/stage1`
builds an allowlisted set of assets in memory from the checked-out
prototype. It binds only to `127.0.0.1:5028`. No hosting configuration
or file in the original application changes. Restart after a source edit.
The tab stores a sample selection only. Logout clears it. This is an
offline simulation of sign-in and adoption. No identity or lease is issued.

Run `node scripts/stage1/server.js` and open http://127.0.0.1:5028/.
Choose **Simulate Google sign-in**, select Mira Novak, then **Adopt profile**.
Use Logout in the user menu to switch to Nina Keller for the empty state.
Stop this server before running `node scripts/stage1/verify.js`. The verifier
starts its own temporary instance. It needs Playwright on the Node module
path and Chromium. Set `STAGE_CHROME` for an installed Chrome executable and
`STAGE_SHOTS` for a local screenshot folder. Neither setting is required
with Playwright's bundled browser and in-memory comparison.

### Reference inventory

| View or interaction | Expected result with the same sample data |
|---|---|
| Selected profile | Mira Novak and MN on desktop, MN on mobile. Nina Keller and NK after switching. |
| Dashboard | Summary of two discussions, one active vote, one To Do. Guidance and readiness above Chat, Voting and To Do. Context news follows. Mobile stacks these panels. |
| Chat | New shows the square before the library. Important reverses that order. Open the square and its Relevance details. |
| Stacked dialogs | Relevance opens over the thread. Escape dismisses the upper dialog and leaves the thread open. Further Escape navigation returns to the dashboard. |
| Voting and To Do | Park crossing and garden planting appear in the corresponding lists. |
| User menu | Enter opens the menu. Actions has no records. Values, Profile and Settings retain their original sections. |
| No memberships | Nina has empty dashboard lists and no chat rows. The preceding profile's thread is absent. |

The comparison uses the original dashboard markup and unmodified scripts
with a local stand-in for the database in a separate browser context.
Both sides omit remote dependencies, use the same sample reader and
system fonts and fix time to 2026-12-18 12:00 UTC. The check compares
visible text, dialog layers and PNG bytes for full dashboards and viewport-sized dialogs in one browser run.
Capture from the same scroll position so reload restoration and content
below a fixed dialog do not affect comparison.
The picker is captured separately. It has an explicit simulation label.
Legacy sign-up, SDK initialization, automatic repair, remote maps, AI and
writes are unavailable. Guidance, readiness percentages and news retain
the original illustrative copy. They are not calculated for these samples.

The browser trace permits only local GET requests for two HTML routes,
two stylesheets, the logo, Bilim image and local scripts. The server
rejects unexpected hosts, origins, query strings and unknown paths.
A missing mode, wrong project or existing SDK refuses bootstrap. The
content security policy disallows connections and form submissions.
No emulator is required or contacted. The send control reports a read-only
notice. The reader returns copies and rejects writes. This proof covers
the listed read flows only. It does not verify real authentication, access
controls, performance at scale or the deferred write workflows.

### Status log

2026-12-18 — Stage 1 ready for author review. Chrome matched all 14 views
at each of 1366 × 900 and 390 × 844, including the empty profile. One
dashboard initialization per navigation. No unexpected network requests.
The rejection checks passed. Node passed 481 and skipped seven. Python
ran 439 with four skipped and no failures. The original application and
the existing preview on 5018 are unchanged. Zero provider requests, zero
tokens and zero database operations. Stop here before connecting real
sandbox sessions and authorized data in Stage 2.

## Stage 2 implementation plan

Reuse the picker and existing sandbox leases with local test visitors.
Bind a separate loopback preview to 5038, leaving 5018 and 5028 untouched.
Allow only identity, lease and scoped read operations. Adapt explicit
responses for the original interface within a disposable read-only frame.
Distinguish current rounds, imported outcomes and the two action formats.
Check the projections against synthetic data, including empty states,
lease changes and blocked requests. Stop before Stage 3.

### Local visitor decision and review guide

The author deferred Google identification until release preparation.
The SDK popup attempted to load an external Google library. This local
test build skips the popup, Google and the Auth SDK entirely. The server
issues a random visitor identity with no moderator privileges, using the
same synthetic actor format as the sandbox journey test. The normal
sandbox callable still requires Auth. Never deploy this preview or use
its visitor mechanism for external users.

From this branch, with the existing sandbox Firestore emulator running,
use Node 22 with the functions dependencies on NODE_PATH.

```powershell
$env:GCLOUD_PROJECT = 'demo-isr-sandbox'
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8089'
node scripts/stage2/server.js
```

Open http://127.0.0.1:5038/ and choose **Enter as test visitor**.
Search for 1016, adopt the profile, inspect Chat, Voting and To Do,
then use the user menu for Profile, Values, Actions and Issue history.
The Actions source switch starts with grouped records. The individual
source is separate. Check the details disclosure for the original public,
marks, reply links, frozen results and paged messages. Use **Release profile**
to return to search. A separate browser context creates another visitor.
Tabs share a visitor until sign-out. A server restart forgets visitor
sessions. Outstanding adoptions then expire within 30 minutes.

The browser holds a session cookie restricted to the local reader path.
The eight-hour visitor session and renewable 30-minute profile lease
are distinct. A profile ID in the browser grants no access. The server
resolves membership and rechecks the lease before returning data. Only
lease operations can write to the sandbox emulator. The display frame
is disposable and has no direct database, network, storage or identity
access. Sign-out, lease failure or expiry discards the frame. On return
from a hidden tab, the parent verifies the lease before redisplay.

The package reuses the original renderer and styles. The summary counts
active rounds and personally pending ballots separately. Imported rounds
remain historical. Current tallies come from the shared server calculation,
without sending other members' ballots. The reader shows stored Values
coverage and leaves absent scores unknown. A missing source version is
reported as unspecified. No action is scored for Contribution here.

**Limits.** Guidance, readiness and news are labeled examples. Initial
message pages and membership pages contain at most 25 rows each. Additional
pages appear in the history disclosure. Reload for a fresh dashboard.
This stage does not establish unread history, real-time synchronization,
full legacy interaction support, Google authentication or public security.
The server enforces read-only participation even for legacy controls that
are still visible. The original participation preview stays on 5018.

### Stage 2 verification

Use a separate disposable sandbox emulator on 127.0.0.1:18089 with the
same demo project and the access-denying sandbox rules. Never export it
over the persistent sandbox. The browser verifier requires Playwright,
Chromium and an unused port 5038. STAGE_CHROME and STAGE_SHOTS work as
for Stage 1. The sample and checks are for the unchanged PR156 seed and
sandbox round baseline.

```powershell
$env:GCLOUD_PROJECT = 'demo-isr-sandbox'
Remove-Item Env:FIRESTORE_EMULATOR_HOST -ErrorAction SilentlyContinue
node scripts/stage2/sample.js --create-test-sample
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:18089'
node scripts/stage2/checks.js
node scripts/stage2/verify.js
```

2026-12-19 — A full disposable archive restore exceeded the 2 GB test
heap. The alternative rehearsal used 688 copied documents for three
synthetic profiles, plus disposable edge cases. No change to the source
or the 24,953 imported documents was required. The checks covered lease
competition, foreign and expired leases, an empty profile, absent and
text-only Values, separate action histories, membership filtering,
imported and follow-up discussions, message pagination, denied commands,
desktop and mobile navigation, release and sign-out. Profile 1016 showed
six discussions, four current votes, four pending and one To Do. Profile
8418 had 104 memberships and 40 current rounds. This was a sampled
rehearsal, not a new full-database integrity audit.

**Status log, 2026-12-19.** Stage 2 ready for review. Repeated the
rehearsal from a fresh 688-document sample. Node passed 481 with seven
skipped. Python ran 439 with four skipped and no failures. Verified a
20-result page, a next cursor, profile 1016 and an unadopted session
against the persistent sandbox without reserving any profile. No external
sign-in, provider requests, deployment, normal access or imported writes.
Google sign-in and real-user attribution remain deferred for this preview.
Stage 3 is outside this change.

## Stage 3 plan and review

The author approved Stage 3 after PR157 and PR158. Work on the isolated
preview branch only. Keep the existing 5018 and 5038 previews available.
Serve the next local package on 5048. Reuse the temporary test visitor,
the sandbox lease checks, discussion transactions and original controls.
Authorize moderator sessions from the local machine outside the web UI.
Preserve imported parents and marks. Refresh on demand, on return and
after actions. Measure a two-session exchange before considering polling.
Test in a disposable emulator with before/after seed comparisons. No
normal database, deployment, real Google identity or voting/task changes.

### Local discussion preview

Run the Stage 2 launch commands from this branch with the same isolated
demo project and Firestore emulator. The evolving package remains under
`scripts/stage2` and now serves http://127.0.0.1:5048/. Earlier instructions
for 5038 and read-only operation describe PR158. No deploy or changes to
the existing 5018, 5028 or 5038 processes are required.

1. Choose **Enter as test visitor**, search for **1016** and adopt. In a
   separate browser context use **8418**. Both belong to discussion 188
   in the baseline. Pick an open shared discussion from Chat.
2. Use the original message input and Send, Reply, Cancel reply, React
   and message sorting controls. The first imported message remains the
   description. Use **More imported messages** or **Earlier sandbox
   messages** for older pages. Unavailable parents keep a reference.
   Original marks and sandbox reactions are separate. A visitor can
   withdraw only their own reactions. Two distinct reactions per profile
   per message is the limit. Removed messages keep their replies.
3. The user menu provides **Release profile**, **Sign out** and **Visitor
   reference**. These are temporary local identities. No real Google
   identity, external sign-in, paid calls or new Firebase rules are used.
   Use the existing launch prerequisites and Stage 2 tests on an empty
   disposable emulator. Run `node scripts/stage2/race.js` followed by
   `node scripts/stage2/discussion.test.js` last. The latter closes a
   test discussion on the disposable copy only.

### Moderation

Visitor sessions start without moderator rights. The machine owner can
choose one local test session by the 24-character reference in the user
menu. In PowerShell from the feature checkout run the following with
that reference. Reload the page after granting or revoking.

```powershell
$reference = Read-Host 'Visitor reference'
node scripts/stage2/moderator.js grant $reference

# Later, to revoke the role
node scripts/stage2/moderator.js revoke $reference
```

The owner approval file lives outside the served package under the
Windows user's local app data. Its lifetime cannot exceed eight hours
or the session lifetime. This assumes a trusted local Windows user.
There is no web role-grant command. The existing Google test owner on
5018 is separate. Never expose this preview to external users.

In **Moderation**, search by profile ID, visitor reference or sandbox
account ID. Review a page and confirm removal of a particular visitor
message, reply or reaction. Imported records cannot be selected for
removal. Ordinary users receive no audit identifiers or visitor names of
other users. **Close discussion** requires a second confirmation and
creates a separate closure document for an open imported chat. Follow-ups
remain subject to their existing governance rules. Closed history stays
available through Issue history. Proposals, voting, tasks, profile editing
and Values changes are outside this stage.

### Refresh and preservation

- The browser never connects to Firestore. The parent checks its visitor
  session and supplies the lease. The original frame holds per-topic drafts
  and read cursors only in memory for the current adoption. Existing history
  starts read. A later unseen latest post contributes one unread indicator,
  not an exact count of every intervening message. Reload starts a new
  in-memory view. Release, exit and lease failure dispose of the frame.
- Refresh after actions, on focus and with Refresh or Refresh messages.
  Visible open chats additionally use a same-server change signal after an
  authorized read. A request waits up to 25 seconds without database polling.
  The reply is a change flag only. A change triggers a fresh authorized
  read of loaded pages. Leaving the thread, hiding the page or ending the
  session stops the watch. Changes from other processes (including 5018)
  need a focus or manual refresh. Browser refresh requests use a generation
  counter to ignore stale pages. A retry of an uncertain mutation reuses
  its operation ID. No automatic replay of uncertain writes.
- Test measurements count documents returned by transaction reads, including
  missing point lookups. They are neither billing estimates nor performance
  guarantees. On two simultaneous local sessions, checking membership for
  one public instead of enumerating every membership reduced a two-request
  explicit refresh from 502 to 90 documents (468 to 388 ms). For three
  loaded pages on focus, reads fell from 167 to 107 (875 to 879 ms).
  This motivated change signals instead of periodic full reads.

### Stage 3 status log

2026-12-19 — PR157 merged at d692db0 and PR158 at 957cb8c. Implemented
Stage 3 in the separate preview. The two-browser test used 1016 and
8418 in Visitor intercom names (188). Rebuilt a 688-document disposable
sample from the existing sandbox. Exercised the lease race, duplicate
send, reply to a seed and a visitor, two-mark limit, withdrawal,
replacement visitor, stale/expired access, markup safety, draft and
scroll preservation across refresh, moderator removal, surviving reply
and manual closure. Verified the original discussion and 26 message
paths, contents and update times before and after. The final automatic
delivery took 1,050 ms from Send including commit in this local run.
The persistent preview returned both available profiles without adoption
or a message. No normal access, external authentication, provider calls
or deployments. The clean Node run passed 481 with seven skipped.
Python ran 439 with four skipped and no failures. Earlier concurrent
and reused-copy runs hit a worker timeout and an experiment file
limit respectively. No test or quota thresholds changed.
Stage 4 remains outside this approval.

## Stage 4 plan

The author approved Stage 4 on top of PR159. Reuse the existing protected
follow-up, ballot and start/finish support commands, the original proposal
form and the shared 30% rules. Store structured proposals only with sandbox
rounds. Verify each assignee against the fixed public and resolve synthetic
names on the server. Preserve old label-only choices. Keep imported decisions
and manual discussion closure separate. Do not enable other management
actions, automatic task creation or public sign-in. Test on a disposable
sandbox, then serve a separate local preview on 5058.

## Local proposal and voting preview

Run `node scripts/stage2/server.js` with `GCLOUD_PROJECT=demo-isr-sandbox`
and `FIRESTORE_EMULATOR_HOST=127.0.0.1:8089`. The current checkout serves
http://127.0.0.1:5058/ and requires the isolated persistent emulator.
The earlier ports refer to earlier builds. Use a temporary test visitor.
Stage 4 has its own session. Release any prior adoption before switching
previews to use the same profile. There is no Google login here.

- In Chat choose **Start new topic** and select an existing public, or
  **Create follow-up** from an imported discussion. Pick Bilim or Andim.
  The new issue keeps the source public's fixed membership and ISR weights.
  The source and its history remain unchanged. Only a moderator can close
  the imported chat. Follow-ups use the existing sandbox deadline rules.
- Use **Propose option** on the follow-up. Enter a name, cost, funding
  source, resources as needed and at least one step with a leader. The
  server resolves names, checks the fixed public, validates the shared
  option fields and stores proposal details by index alongside stable
  labels. Each round allows 20 options, each option up to 20 resources
  and 20 steps, and each step up to 500 characters. Existing choices
  without structured details remain valid.
- Management support is separate from turnout. At least one option is
  necessary to start. Finishing requires at least 30% ISR turnout and a
  unique leader. Both actions require 30% management support. Below that
  threshold support can be withdrawn. Crossing it opens a confirmation.
  Cancelling leaves that change uncommitted. The preview binds the
  confirmation to the same visitor, lease, operation, topic and revision
  for two minutes. Any intervening change requires a fresh decision.
- In Voting choose an option and confirm. The existing sandbox rounds
  use manual finish. A replacement visitor cannot change another
  visitor's recorded choice. The original imported vote and the sandbox
  round can share an ID. Only the separate sandbox round accepts ballots.
  The winning option appears in To Do and Issue history. No automatic
  task creation, reassignment or task edits are enabled in this stage.
- Keep the Stage 3 refresh and moderation rules. Refresh after switching
  previews or changing data in another process. The local preview records
  the adopted profile and a temporary visitor reference.
  No new management actions, provider calls, normal-mode connections,
  rule changes or deployments are part of this work.

### Stage 4 status log

2026-12-19 — Implemented on top of PR159. The Stage 4 browser test uses
a separate seeded ballot and a three-member synthetic public weighted
3, 3 and 4. Only the disposable emulator on 18089 accepts test writes.
After making a fresh sample, run the Stage 3 checks in order, followed
by `node scripts/stage2/governance-checks.js` and
`node scripts/stage2/governance.test.js` with the preview port free.
The latter checks an archival issue's update time as well as the
follow-up source, cancellation of both confirmations, the original
proposal form, resource display, assigned step and frozen winner.
The fresh 688-document rehearsal passed. The mobile release check
caught a stale picker while switching profiles. Keep that picker hidden
until the fresh session arrives. The rerun verified the expected 40
active rounds for 8418 after releasing 1016. The clean repository run
passed with 481 Node passes and 7 skips, and 439 Python tests including
4 skips. The persistent preview check ended without adoption.
Stage 5 requires separate approval.

## Stage 5 plan

The author approved the complete original To Do workflow after PR160.
Keep archived issues and tasks read-only. Generate stable task documents
once from each winning structured step at sandbox approval, including
deadline approval. Allow manual steps only for winners without a plan.
Use the original cards with the existing adopted-member commands for
assignment, progress, completion and reopening. Extend the protected
task transaction for subtasks, results, cancellation, restoration, comments,
replies and reactions. Retain dependent history and private attribution.
Verify the lifecycle with different visitors in a disposable emulator
before serving the new localhost preview on 5068. No normal-mode,
provider, identity or deployment changes.

## Local To Do preview

Use http://127.0.0.1:5068/ for the entire workflow, including voting.
Earlier previews run earlier code. Start this build with
`node scripts/stage2/server.js`, `GCLOUD_PROJECT=demo-isr-sandbox` and
`FIRESTORE_EMULATOR_HOST=127.0.0.1:8089`. Use local test visitors.
Normal mode, public login and deployed services stay disconnected.

### Try it with two profiles

At the initial read-only check there were 76 untouched sandbox voting
rounds and no approved sandbox boards. The To Do filter needs an approved
sandbox round. Leave it off to start. Historic tasks remain read-only.
No individual profile reached 30% of the ISR pool in any of the 194
original publics. In Smoking zone relocation (#92), 591 held 22.75%
and 4682 held 12.95%. Their combined share meets the threshold.
Use separate browser sessions or release one adoption before switching.
The following actions create actual sandbox activity.

1. Adopt 591. Open Chat, start a new topic and choose #92 as its
   existing public. Propose an option with a cost, funding source and
   at least one step assigned to 591. Support starting voting.
2. Adopt 4682. Refresh and open that follow-up in Chat. Support starting
   voting and confirm. Vote for the structured proposal. Have 591 vote
   for it too. The voting and management shares are separate.
3. Once turnout is sufficient and the leader is unique, both profiles
   support finishing. Confirm the transition. Open To Do to see each
   winning step. Save progress as 591, transfer to 4682, then complete
   and reopen it as 4682. For manual task creation instead, finish a
   sandbox vote with a label-only winner.
4. Use Break down for a subtask, including a public member and optional
   date. Use the comment bubble to discuss a task or subtask. Use the
   checkboxes for completion and reopening. Results are editable by
   the responsible profile on completion. Refresh tasks discards
   pending edits only after confirmation.

### Storage and permissions

- Public confirmation and deadline approval both create the winning
  tasks in the same transaction as the frozen result. Identity depends
  on the round, winner and step position. Equal step text is allowed.
  Tasks start pending at zero. A member may add manual tasks only when
  the winning option has no structured steps. The board sits below
  `sandboxRounds/{round}/tasks`. No browser writes to original issues.
- The responsible profile may transfer unfinished work, report 0–99%
  progress, complete at 100%, save results, reopen, cancel or restore.
  Reopening and restoration reset progress to zero and retain notes.
  A parent assignee controls subtask creation and removal. Each subtask
  assignee controls their own completion, reopening and results. Removal
  hides a subtask and retains its history. A canceled task blocks changes
  to its subtasks until restoration. No task operation recalculates ISR,
  restarts voting or modifies the winner.
- A task revision covers its children. Stale or unauthorized changes
  fail. All visitor edits use the active adoption, fixed public,
  server-validated targets, operation digest and private audit record.
  Display names come from the synthetic profiles. Moderators can
  redact individual comments or remove the precise reaction, preserving
  independent replies. The role grants no task ownership. Reactions are
  limited to two types per profile and target. A new visitor cannot
  withdraw another visitor's mark.
- The preview uses existing task markup and per-board change signals.
  A remote change leaves an unsaved draft visible and prompts for a
  refresh. The current in-document task tree bounds notes and comments
  to 2,000 characters, replies to 32 levels and tree edits to under
  750,000 serialized bytes. A larger workload would need pagination
  and separate comment storage.

### Stage 5 status log

2026-12-19 — Merged PR159 at 1f64787 and PR160 at 433c7c1. Stage 5
runs on the same isolated project with a separate preview session.
For reproduction use the Stage 4 disposable rehearsal on 18089 with
5068 free. Run the membership, browser, race and discussion checks,
then governance-checks.js, governance.test.js, task-checks.js and
tasks.test.js in scripts/stage2 in that order. The last two scripts
need the synthetic public created by governance-checks.js. The tests
refuse the persistent emulator. Stage 6 remains outside this approval.

Two simultaneous approvals first exposed a lock timeout in the local
Firestore emulator. The preview now queues task and voting requests by
round within one process. Each queued operation still checks its lease,
public and permissions in its own transaction. Separate processes rely
on the database guards. Two consecutive transaction runs passed after
this change. The browser test also confirmed that remote changes leave
an unsaved note visible until the visitor confirms refresh. The moderator
test targets the parent by ID and checks that its child survives.

All eight checks passed in order on a new 688-document disposable copy.
The repository suites passed with 484 Node passes and 7 skips, and
439 Python tests including 4 skips. The persistent 5068 picker check
confirmed both example profiles available and ended without adoption.

## Stage 6A plan

Use the original Profile cards and Values editor in the isolated preview.
Save only allowlisted self fields under a separate versioned profile
overlay. Keep source identity, actual connections, coordinates, public
membership, attribution, imported narratives and scores intact. Permit
section reset. Reject stale revisions and source drift. Display score
coverage in canonical order and mark the imported vector as historical
after narrative edits. Test on 18089 before serving 5078.

### Stage 6A review

Open http://127.0.0.1:5078/ with the Stage 5 server command.
Use Profile → Change for demographics, fictional anchor labels, relationship
descriptions, work and skills, or features. These are profile annotations.
The original identity, picker, public membership, maps, scoring and
actual relationship graph do not change. Use Values → Edit to revise
the narrative. Restore imported data one section at a time. Edits persist
for the adopted profile across visitors. A source timestamp and revision
guard against stale writes. Each edit retains its previous section and
private visitor attribution. A changed source holds edits for review.

The vector display refers to the import. The ten domain lengths in order
are 18, 17, 8, 18, 6, 6, 21, 18, 6 and 27. Missing domains retain null
slots. A shape check cannot authenticate the order within a legacy array
without item IDs. Unknown versions remain unspecified. The editor never
creates scores or submits provider requests.

### Stage 6A status log

2026-12-19 — PR161 merged at abebc5c. Test with profile-checks.js
and profile.test.js under scripts/stage2 against the disposable 18089
sample. Use port 5078 only for this build.
The access checks and desktop/mobile regression passed. Profile edits,
Values cancellation, save, reset, stale versions, duplicate operation IDs,
unauthorized fields and unchanged imported records passed on 18089.
Node passed 484 with seven skips. Python ran 439 with four skips and
no failures. The persistent preview was checked without adopting.

## Stage 6B plan

The author approved independent issue creation and joining after PR162.
Keep Check and Create in the original form. Use deterministic offline
matching on fictional locations and approved synthetic profile fields.
Use shared relevance and ISR utilities. Label preview scores as test
scores and keep imported embeddings separate. Bind the checked inputs
and candidate scores to a short-lived server draft and the current
adoption. Recheck duplicate titles at publication. Offer explicitly
eligible visitors a join path while the new discussion is open and
before any support is recorded. Store new work only in the sandbox.
Keep the existing follow-up path. Test against a disposable emulator.

### Stage 6B review

Use http://127.0.0.1:5088/ with the same sandbox-only server command.
Open Chat → Start new topic. Enter a title, description and fictional
city, then click Check. Review the proposed public and any related
titles before Create. An identical normalized title already in the
archive or sandbox is blocked. Use Find existing issues to search
the latest 50 independent issues by title. An eligible outside member
can join an open discussion and see it in Chat. Create follow-up
still uses an existing public.

The deterministic matching fixture screens eligible sandbox profiles
using 70% geographic proximity and 30% text overlap. Work and skill
text supplies the test expertise signal. It uses the shared ISR
normalization with 60% relevance, 20% expertise and 20% constant
Contribution. The creator is included and up to 23 other candidates
at or above 0.15 relevance are selected. Joiners meet that threshold
and the public can grow to 48. Joining recalculates normalized weights
while the discussion is open and stops permanently at the first
recorded support. This bound keeps the preview transactions small.
The scores test the workflow. The MR1 analyzer, vector matching, real
provider interpretation and relative cohorts still require their own
evaluation. Imported issue and profile embeddings remain outside the
fixture. Descriptions of earlier independent issues are visible in
search to adopted visitors while joining is open.

The twenty-minute draft binds exact checked inputs, score rows, visitor
and adoption. Create rechecks duplicates, score inputs for selected
profiles and the lease in its transaction. Same-draft replay returns
the original issue. New issues reuse sandbox rounds and existing
discussion, proposal, voting and task flows.

### Stage 6B status log

2026-12-20 — PR162 merged at 245d2f7. The sandbox transaction and
Chrome tests passed for independent Check, Create and Join, including
input invalidation, unsafe state refusal, duplicate checks, membership
and discussion handoff. The new fixture creates test profiles only on
the disposable 18089 emulator. Run independent.test.js last.

## Stage 6C plan

Bind moderator assessments to trusted sandbox completion receipts, source
task evidence and a terminal source board. Use the canonical 145-item
rubric and reviewed numeric inputs. Keep imported action history and
unreviewed actions outside the scoring path. Use the existing item
alignment, Force, marks and voting normalization for newly created MR1
publics. Pin their reviewed inputs and original member Values for Join.
Test eligibility, signed weights, corrections and frozen votes offline.

### Stage 6C review

PR166 merged at 1f31d68. In the isolated preview on 5108, adopt a
member of the source public with its existing moderator role and use
Review Contribution on a completed top-level To Do item. The source
board must have reached a decision and all its tasks must be complete
or canceled. The server checks the completion receipt and the reviewed
task source. The moderator records affected items, observed effects,
and the evidence for time, relevant practice and Result. The selector
uses all 145 canonical item IDs. A reviewer can explicitly leave items
unknown. Completion by itself never produces a score.

Approvals are attributed and retained as immutable audit records.
New calculations select only the current approval for each task.
Reopening the source board or changing its reviewed evidence excludes
it from future calculations until the source and review are current
again. The assessment treats separate subtasks as evidence of the
parent action to avoid double counting. Imported actions are available
for historical display under their existing rules.

New MR1 publics use applicable reviewed task actions with the
145-item method, Force, eligible marks and the signed Contribution
normalization. Imported profile Values are relevance-weighted by known
item slots. Missing or incompatible vectors contribute unknown slots.
No context activation is inferred from task titles. Where source
context is unavailable the existing missing-context path applies.
Stage 6C originally used the previous matching weights without reviewed
source history. The signed baseline amendment supersedes that default
for newly published sandbox MR1 publics.
Under assessed weighting, no applicable item evidence gives zero
Contribution. Signed ISR is clipped at zero for voting.

Check and Create bind the reviewed history and member Values.
An existing public retains the same reviewed history on Join and
recomputes against its enlarged public. A changed incumbent Values
vector is refused on that Join so a saved public cannot silently
change meaning. Default MR1 Join remains available before the
voting-support cutoff. Imported rounds, fixed-weight follow-ups, and
past ballots and outcomes are preserved.

### Signed baseline amendment

The author approved signed Contribution from the first Check for new
sandbox MR1 publics after the Bilim comparison in PR173. With empty
reviewed history, every raw and normalized Contribution is zero.
Check and Create use the same signed computation and bind a snapshot
even when its review list is empty. An unpublished draft with the old
neutral baseline requires a new Check. Existing publics without a
Contribution snapshot retain the previous Join path. A new public
with an empty pinned review list keeps it on Join. This change does
not migrate published publics, touch the voting thresholds or alter
a frozen result.

The disposable integration test published an empty-history public with
weights 0.85 and 0.85. A later approval raised the assignee to 1.00 in
a new public while leaving the other weight at 0.85. The negative
review and its withdrawal produced 0.70 and 0.85 for the assignee in
separate new Checks. Join kept the empty pinned history on the new
public, and an older fixture without a snapshot used the legacy
weights on Join. A stale neutral draft required a new Check. Signed
empty-history fixtures passed support and turnout checks below, at
and above 30%. Existing reviewed publications and the earlier frozen
result retained their weights. The rehearsal made no provider calls.

### Stage 6C status log

The isolated rehearsal on 18104 exercised review from the original
To Do interface, the canonical selector, source verification,
unauthorized and stale review rejection, and saved signed weights.
An approved positive task changed the acting member's weight to
1.00 against 0.85 for its peer. The corresponding negative fixture
changed it to 0.70 in the next public. An open-public Join recomputed
the pinned positive case to 1.33, 1.15 and 0.25. Reopening the source
task removed it from subsequent calculations and preserved the
pinned case. Reproduce with scripts/stage2/contribution.test.js,
a fresh demo-isr-sandbox emulator on 18104, and the existing
Playwright Chrome path. No provider calls or production access.

A read-only publication-size check for the 4,585-member Andim case
initially exceeded the emulator message limit. Pinning the same incumbent
Values with one canonical digest reduced the fixture snapshot to 646
bytes and passed the capacity check. An incumbent vector change makes
Join fail before it changes any membership or weight. No full-roster
Contribution publication was committed to the persistent sandbox.

## Stage 6D plan for approval

Extend the existing moderator dialog with date range, action type,
visitor reference and profile filters. Show the source, target and
current correction status. Page by timestamp and receipt ID. An
explicit export uses the selected range and omits account keys and
private assessment evidence. Both paths require a moderator session.

Preview each correction and require a reason. Recheck the target,
revision and dependencies inside the transaction. Retain the original
operation and add a new attributed receipt. Duplicate or stale
confirmations must leave later work intact.

- Preserve replies when hiding posts or comments. Remove only the
  selected reaction. Retain source content privately for new reversible
  hides. Older destructive redactions may be irrecoverable.
- Restore a Profile or Values section only if the selected edit is
  still current and the source revision matches. Flag later edits for
  review instead of overwriting them.
- Withdraw a Contribution assessment from future scoring while
  preserving its attribution and the histories pinned to existing
  publics.
- Show dependencies for issues, votes, assignments and completions.
  Keep frozen results and dependent actions intact.

Reset here means targeted correction of visitor activity. A full
sandbox reset, deletion of audit records and retention periods require
separate decisions. Imported history is preserved.

Test authorization, redacted exports, date boundaries, pagination,
replay, stale requests, surviving replies, and preservation of later
edits and frozen results. Use two visitors and a moderator on a
disposable isolated emulator. Stage 6D awaits implementation approval.

### Stage 6D implementation

PR167 merged at 675680e. Use the isolated preview at
http://127.0.0.1:5118/ and sign in with an authorized local moderator
session. The Moderation dialog filters by inclusive UTC dates, action
family, visitor reference and synthetic profile. It orders records by
timestamp and receipt ID. The JSON export uses the selected filters
and is metadata-only. Exports exceeding 500 matching entries or the
bounded scan require a narrower filter.

Preview a receipt and supply a reason before applying a correction.
The server checks the moderator session, exact target and revision in
the transaction. New hides retain a private reversible copy and write
a separate correction receipt. Older destructive removals with no
backup remain irreversible. Profile and Values correction affects
only the current section and requires a matching source revision.
Contribution withdrawal affects future scoring. Existing pinned history,
imported records, later edits, dependent replies and frozen results
remain intact. Issue, task and voting operations show explanatory
dependency status without automatic reversal.

The disposable 18114 rehearsal verifies moderator authorization,
same-timestamp pagination, date boundaries, restricted export,
visitor and profile filters, reversible messages and task comments,
preserved replies, refusal to replace a later reaction or Values
edit, and future-only assessment withdrawal. The browser downloads
the filtered JSON and verifies its contents. Run
scripts/stage2/moderation.test.js on a fresh, empty demo-isr-sandbox
emulator with the existing Chrome and Playwright setup.

No provider calls, scheduled worker changes or normal-mode writes.

## Stage 7 acceptance plan

PR168 merged at 9f81a95. The read-only preflight confirmed 9,150
eligible profiles on the isolated sandbox Firestore emulator and HTTP
200 from both the Stage 1 reference and Stage 6D integrated preview.
The checks did not exercise sign-in or visitor actions.

1. Run one integrated Chromium journey from the original interface.
   Use two disposable synthetic visitors and one local moderator.
   Cover profile search and adoption, discussion and replies, a
   reaction, both 30 percent voting transitions, the frozen result,
   task assignment and completion, reviewed Contribution, one
   targeted correction, and release. Keep the already verified
   behavior of independent issue creation and MR1 Join as regression
   checks. Verify one durable operation for each deliberate duplicate
   submission attempt.
2. Run a separate transport test with actual Firebase Auth and
   Functions emulators and disposable Firestore. The integrated
   preview uses local synthetic sessions. The existing callable has
   fixed origin and emulator guards for the persistent ports.
   Create a temporary, untracked copy of just the sandbox Functions
   package and config. Substitute the exact disposable loopback ports
   in that copy and leave the tracked guards strict. Use project
   demo-isr-sandbox, Auth 19109, Functions 15019, Firestore 18089,
   test origin 15018, hub 14419 and logging 14519. Admit calls only
   from the test origin. Prove authentication, denial without a token
   or with the wrong origin, lease checks, and a representative
   authenticated read and write. Use fictional test identities and no
   real Google OAuth. Report transport results separately from the
   integrated browser session.
3. Reuse the Stage 1 desktop and mobile reference fixtures and
   capture matching integrated states at the same viewports. Inspect
   structure, key interactions, layout and overflow. Measure first
   usable dashboard time, same-topic refresh latency, and requests
   and document reads for the rehearsed actions. Record the baseline
   and integrated measurements with identical fixture and timing
   definitions wherever the paths are comparable.
4. Read all 24,953 seed paths from the local persistent sandbox in
   aggregate-only before and after checks. Compare path, update time,
   and canonical typed data, and cross-check original typed digests
   against the import manifest. Verify exact seed equality across
   the rehearsal, no unexpected connection attempts, and zero
   duplicate durable operations. Keep visitor additions outside the
   seed comparison. Investigate any mismatch before marking the
   rehearsal complete.
5. Run the complete Node and Python suites. Stop the disposable
   processes and retain aggregate results and synthetic screenshots.
   Present the evidence for acceptance before changing the active
   preview or retiring a screen.

The 5118 preview and persistent sandbox remain available during the
rehearsal. Keep all browser writes on disposable Firestore, make no
provider calls, and leave the Free Values worker and normal mode
outside the rehearsal. Stage 7 rehearsal implementation awaits
approval of this concrete setup.

### Stage 7 rehearsal results

PR169 merged at `9bc9937`. The author approved the disposable rehearsal.
The integrated browser ran on loopback 15118 with Firestore 18089.
Two local visitors and a third moderator adopted synthetic profiles.
The original interface passed the discussion, reply, reaction, both
30% voting transitions, task assignment and completion, 145-item
Contribution review, correction and release checks. A deliberate
double-click created one durable post. The moderation correction
preserved its reply. Task completion and Contribution review preserved
the frozen voting result. Independent creation and MR1 Join also passed
on the Bilim and Andim fixtures. The browser recorded zero unexpected
origins.

The separate Firebase Auth and Functions rehearsal passed on 19109
and 15019. Missing authentication and wrong origin were rejected.
An emulator token authorized profile lookup and adoption. A stale
lease could not release the adoption, and the current lease did.
The temporary package used local port substitutions, required code
dependencies and dummy credentials. The tracked callable and its
strict guards stayed unchanged.

Desktop and mobile captures retained the original dashboard layout
without horizontal overflow. The integrated dashboard adds Refresh
and labels mock guidance and readiness as examples. A matched control
read the same 25 Stage 1 fixture rows through both editions. Stage 1
shows its legacy voting fixture as active. The integrated view counts
active sandbox rounds, and this matched control seeded imported
history without one.

| Adopt click to visible summary | Stage 1 fixture | Integrated with matched fixture |
| --- | ---: | ---: |
| Desktop 1366 × 900 | 823 ms | 999 ms |
| Mobile 390 × 844 | 517 ms | 528 ms |

The integrated matched case issued two POSTs and returned 38
transaction documents per view. In the full journey the sampled
desktop and mobile summaries took 1,006 and 1,079 ms. The compose
and send to visible remote message took 924 ms across eight POSTs and
288 observed transaction documents. These are spot measurements.
Transaction counts include point lookups and background requests in
the observation window. Stage 1 has no networked thread refresh.

The reproducible checks are in `scripts/stage7`. Run `verify_seed.py`
with the pinned archive and explicit sandbox project and Firestore
8089 before and after, supplying the before report to `--compare`.
For the browser check copy the Stage 1 and Stage 2 assets and their
tracked dependencies to a scratch package, retain the reference on
5028 and substitute 15118 for 5118 in the scratch Stage 2 files.
Use a fresh 18089 instance. Run `sample.js --create-test-sample`
and `governance-checks.js` before `journey.js`, then
`independent.test.js`. For the matched dashboard, run
`journey.js --matched-dashboard` against a separate empty 18089
instance. For the transport check use the exact disposable ports
above and the scratch Functions package with the sandbox callable
and its transitive dependencies. Run `transport.js` from
`firebase emulators:exec` with the sandbox project. The runnable
checks refuse an unexpected project or Firestore target.

Both read-only scans verified all 24,953 imported documents against
the pinned archive. Zero were missing or different. The before and
after aggregate of the exact path, creation time, update time and
canonical typed contents was identical.
SHA-256 `474922dc06a121f2bc5fe492d024969740e2a7195d87d63fa6a5be7b531b3303`.
Visitor additions were outside this check. All disposable test ports
were closed after the rehearsal.

The fresh checkout Node suite passed 484 tests with seven skipped.
Python ran 439 tests with four skipped. The first local Node run hit
a timed session expiry. Reusing that test checkout exhausted an E1
fixture quota. The clean rerun used fresh test state.

No provider calls or normal-mode connections were made. The Free
Values task was left in place. Keep the active preview and existing
screens available until author acceptance.

## Local sandbox cutover

The author accepted Stage 7 and authorized the local cutover. PR170
merged at `42e8189`.

Use http://127.0.0.1:5128/ as the primary local sandbox. The previous
integrated preview remains available at http://127.0.0.1:5118/ and the
legacy preview at http://127.0.0.1:5018/. The primary runs the accepted
package from `A:/BackUp/isr-mvp/local-sandbox/42e8189/app` with only a
local port and cookie-name substitution. The previous 5118 package is
retained in the sibling `fallback-5118` directory. Each package has
`start-local-sandbox.ps1` for local restart when its port is free.

The primary uses sandbox project `demo-isr-sandbox` and the already
running Firestore on `127.0.0.1:8089`. The cutover did not restart or
restore that datastore. The fallback and primary sign in independently.
Existing adoptions can continue in their previous preview and retain the
same lease. Switching previews never clears an existing lease.

The Firestore-only checkpoint is in the release directory under
`checkpoint`. Its export includes 25,033 documents across 12 paths or
collection groups, including the 24,953 imported documents, 76 sandbox
rounds, two adoption records and two profile leases. The emulator's
native streaming reader decoded every record, checked the sandbox
project and unique paths, and matched all collection counts with the
running sandbox. The eight-file SHA-256 manifest is
`checkpoint-hashes.json`. The backup was verified offline without a
test restore because another full emulator would put pressure on host
memory. It is a checkpoint for recovery, never a source to overwrite
later sandbox edits during UI rollback.

Read-only desktop and mobile smoke checks passed for the primary.
The prior preview answered independently when both cookies were present.
The original and fallback endpoints answered, and the revision
fingerprints for all adoptions, leases and sandbox rounds were equal
before and after the smoke check. To roll back the UI, return to 5118
and keep the same datastore. No provider calls, normal-mode connections,
or changes to the Free Values task were made.

## Sandbox recovery rehearsal

The author approved restoring the drive A checkpoint into a disposable
sandbox and testing UI fallback after later edits. The source is
`A:/BackUp/isr-mvp/local-sandbox/42e8189/checkpoint`. All eight original
checkpoint file hashes matched the cutover manifest.

The emulator's native loader exhausted a 2 GiB Java heap during lazy
initialization. The successful attempt restarted only the disposable
emulator on loopback 18124, with an empty `demo-isr-sandbox` database
and the isolated sandbox rules. The recovery script streamed the
original export through the emulator's native entity decoder and
converted each record to its typed Firestore representation. It sent
binary create-only writes in batches of at most 48 records or 4 MiB of
document payload, then read each batch back from the disposable
database and compared every path and typed field. Firestore assigned
new metadata timestamps to the restored copies.

All **25,033** records matched, including the **24,953** imported
documents and the sandbox records present at the checkpoint. A
separate read verified the 12 root collections and collection groups
against the checkpoint inventory before making any test edits.
Typed read-back proof SHA-256
`dddb980e508c71924cc8781f6b5624ff05404e0e8ff9c475d9150a5f8af7a5f1`.

Copies of the accepted primary and fallback packages ran on ports
15128 and 15138 against the same restored database. The rehearsal
used their actual HTTP endpoints after browser automation encountered
profile-modal timing issues. An adopted profile received a demographic
edit and a Values text edit. The fallback initially refused to adopt
the already leased profile. After releasing it, the test adopted from
the fallback and then returned to the primary. Both previews read
both later edits at revision 2. Both audit receipts, the imported
profile, existing leases, all 76 rounds, and two overlays from earlier
test attempts retained their versions through the switch.

To repeat the restore, start a fresh disposable Firestore emulator at
127.0.0.1:18124 for `demo-isr-sandbox`, verify the original manifest,
and run `scripts/stage7/recovery/CompareCheckpoint.java` with Java 17
and the Firestore emulator JAR on the class path. Pass the checkpoint
directory and `--create-only`. Run the collection inventory checks
before opening the scratch previews. Run
`scripts/stage7/recovery/fallback.js` with the same project and
emulator environment and both scratch previews listening. Aggregate
receipts are in `A:/BackUp/isr-mvp/local-sandbox/recovery-4d23854`.

The disposable ports closed. The persistent sandbox retained its
running process and both existing previews responded. Values remained
Free-only, normal mode stayed isolated, and the rehearsal made no
provider calls.


## First-time Bilim visitor follow-up

The author approved three changes after the visitor rehearsal. Use the
weights recorded for the displayed issue in the scoring legend, including
the relevance breakdown. If a view lacks a recorded breakdown, omit
that legend. Show the offline MR1 settings on Check as well as on the
published issue.

For a signed Contribution public, compare its published member weights
with the same roster, scores, and settings with all Contribution scores
set to zero. Show a reviewed-task count and the difference where it is
relevant. Check that the saved scores reproduce the published weights
before explaining them. Keep review text and reviewer details out of
the public view. This comparison is a read-only explanation.

The adoption picker accepts the exact title of one open sandbox round.
It shows only profiles already in its public and keeps the existing
filters and lease checks. A closed round or a title shared by multiple
open rounds does not resolve. This is a member lookup and does not
change MR1 matching or Join eligibility.

### Status log

The approved changes are implemented on the visitor-cues branch. The
sandbox reader uses the stored coefficients and the pinned review
snapshot. No data migration, provider access, or normal-mode changes
are required.

Verified on 2026-12-23 with a disposable sandbox emulator and Chrome:
the adoption results matched the open public, the saved legends rendered
as R60 E25 C15 and D0 G70 S15 X15, and the reviewed negative example
showed 0.850 with Contribution set to zero and 0.700 published. The
API also verified a positive change, recalculation after Join, and
read access restricted to members. The standard suites passed
(484 Node tests and 435 Python tests, with 7 and 4 skipped).

## Guided sandbox test and adoption improvements

Use the integrated local sandbox only. Desktop means the existing layout wider
than 48rem. A map click activates the geographic filter and selects its center.
Show six rows on desktop and retain the compact selector on narrow screens.
Replace manual pagination with the entire matching synthetic directory and
count only unleased profiles. Keep the transaction lease check authoritative.
Present name, ID, age and occupation from the same imported identity index used
for filtering. Return no home coordinates. Keep the paginated API for other clients.
Display age beside the effective birth date and resolve relatives by synthetic ID
in the Profile view without rewriting editable IDs. Use completed years in the
existing application time zone. Exercise the journey on a disposable fixture.

In the sandbox new issue modal, put Additional context below its label, aligned
with the full width and styling of Issue Description. Preserve separate inputs,
the MR1 request and preview invalidation on edits. Verify wide and narrow layouts.

### Status log

2026-12-28. The integrated directory used all 9,150 imported profiles in
a read-only browser check. One active lease was excluded from the available
count. A desktop map click enabled Geo, positioned the center at the click
and filtered the results. Narrow screens retained a single-row selector.
Verified the Profile modal with an explicit synthetic relative in a disposable
copy. The picker and related people use imported identity fields. The current
profile's own age reflects any saved date edit.

The three-visitor disposable rehearsal verified Profile and Values saves,
messages, moderation, the 30% vote, automatic task creation, completion
and review. For the same later issue and three members, the assignee's weight
rose from 0.636 to 0.748 and share from 24.94% to 28.10%. The earlier winner
was frozen. No normal database access or model requests. Node passed 484 with
7 skipped plus two additional directory tests. Python ran 441 with 4 skipped.

2026-12-28 issue form follow-up. The sandbox now reuses the description
textarea styling and grid for Additional context, with associated labels
for both the city and context controls. Chrome measured both textareas at
286 px on a 390 px screen and 672 px on a 1366 px screen, with a 6 px
label gap. Changing either field invalidated the previous MR1 check.
Bilim and Andim checks, creation, Join and discussion handoff passed.
A second three-visitor rehearsal reproduced the same weights and frozen vote.
The two running preview sessions were left intact pending restart.
