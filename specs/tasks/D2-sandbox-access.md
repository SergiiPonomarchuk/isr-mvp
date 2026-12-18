# D2 sandbox access and mode isolation

**14 December 2026.** The [operating modes](../../docs/ISR-MVP-Operating-Modes.md) are an author decision. The implementation plan below is for approval. It covers sandbox configuration, attribution and access. The future normal deployment remains a separate increment.

## 1. Current code and why it needs to change

- The browser initializes the default Firebase app in `prototype/js/main.js` using `prototype/firebase-config.js`. Historical local fixture modes have dedicated project guards. The regular UI still treats the selected profile from browser session storage as an identity hint without server-verified adoption.
- The existing `firestore.rules` on main permit direct prototype access to most collections. That configuration cannot enforce exclusive adoption or protect real names. Google sign-in alone does not close the direct-write path.
- The map uses Leaflet with OpenStreetMap tiles. The browser also has an external Nominatim lookup. A sandbox map must choose the image and a fictional place catalog explicitly. The current OpenStreetMap setup and the U8 test continue to describe the legacy prototype.
- The cloud Functions entry point initializes the Admin SDK. Sandbox configuration must verify that the configured project matches the authorized Auth and Firestore project before using privileged credentials.
- `image/bilim.jpg` was not found in the current tracked tree or the checked project folders. Use an in-memory test image for local mapping tests until the approved asset is available. Confirm image coordinates against seed landmarks before showing seeded markers.

## 2. Proposed implementation choices

- Use distinct Firebase projects for normal and sandbox, with isolated Auth, Firestore, Functions routing and cache namespaces. Select mode through a trusted deployment configuration before Firebase initialization. Use explicit demo project IDs for emulator tests. Keep application domain logic shared.
- Bind each adoption to the authenticated account and the synthetic profile in a Firestore transaction. A unique per-profile lease and a per-account binding prevent simultaneous adoption and accidental multi-profile writes. Use explicit release on sign-out or profile change and a renewable 30-minute lease for abandoned sessions. All mutations verify the current server-side lease and its ownership inside their write transaction, including writes retried after a lease changes.
- Keep ordinary participant records and screens under the synthetic identity. Store the authenticated account identifier and display-name snapshot in restricted audit records. Capture operation ID, synthetic profile, affected records, server timestamp and the mutation needed for review. The app does not store Google tokens or email in the activity data. An authenticated account without a verified display name cannot adopt until the name requirement is satisfied.
- Give the owner a moderator-only filtered preview by account, display name, profile, and date. Remove visitor-created content through authorized, recorded moderation. For edits, votes or records with later dependants, use an explicit correction or rebuild that preserves other participants' valid work and historic frozen outcomes. Arbitrary reversal of an old action must never roll back another visitor's later change.
- Render Bilim with the supplied image and a calibrated location adapter over the existing seeded coordinates, preserving current relevance and distance inputs. Keep Andim identifiable outside that image. Block external map and place-search requests in sandbox. The future normal design uses the Google Maps JavaScript API when configured for real geography.

## 3. First code increment for approval

1. Add a fail-closed sandbox configuration and separate Auth/Firestore emulator target. Keep deployment configuration for normal disabled. Inventory every current client write and map it to an authorized server operation before allowing public sandbox access.
2. Implement server-backed authenticate, adopt, renew and release with the normal app reading the authorized profile. Exercise Google identity with a synthetic provider identity in the emulator. Preserve the existing historic fixture entry points.
3. Convert one representative mutable flow end to end, preferably a message. Persist its activity and restricted attribution atomically. Verify account A and B racing for a profile, rejection of a write after release or expiry, rejection of forged names and profile IDs, and owner-only visibility of audit metadata.
4. Wire the sandbox image renderer and fictional lookup when the actual asset and anchors are available. Verify that sandbox requests no outside map tiles or place search results, that Bilim placements match the reference image, and that Andim has no on-image marker. Until then an in-memory test image may exercise the adapter.
5. Extend the server write and moderation contracts to the remaining issue, vote, profile, task, reaction and assessment paths in separately reviewed increments. Keep live sandbox sharing gated on a tested private audit collection and authenticated access for every write route.

The repository currently prohibits Firestore rules changes. Sandbox-only rules for an isolated emulator configuration are needed to verify client-write refusal, and later a separately authorized sandbox rules package is required for public access. The active prototype rules, production Firestore, deployment and credentials are outside this first increment. The Google sign-in configuration in the dedicated sandbox project is an owner-controlled release step.

## 4. Acceptance

- Two emulator projects with the same profile ID resolve to their own database only. A wrong configuration, origin or Auth identity fails closed.
- Two distinct Google test identities competing for one profile produce exactly one active adoption. Lease expiry and release both allow a subsequent holder and reject stale writes.
- A representative write and its protected attribution commit together. The legacy synthetic actor stays visible to ordinary participants. Audit lookup and removal authorization are exercised separately.
- The sandbox uses the Bilim image and its fictional place data. Andim is outside the image. Existing seeded coordinates and shared participation calculations remain stable.
- No credential material is copied into code or fixtures. No asset is substituted for the author's Bilim map. No live authentication, data migration, rules deployment or Firestore write is part of approval for this offline increment.

References for implementation include [Firebase project configuration](https://firebase.google.com/docs/projects/multiprojects), [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin) and [atomic Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions).

## Status

- 2026-12-14. Captured the author decision, audited the existing boundaries and prepared the first increment for review. Code implementation awaits plan approval under the repo's specification-first workflow. The Bilim image must be supplied or located before its real map is integrated.

## Implemented emulator preview

The isolated sandbox is served at `http://127.0.0.1:5018/` under Firebase project `demo-isr-sandbox`. Its hosting root contains only sandbox files. The Auth emulator listens on 9109, Firestore on 8089 and Functions on 5019, all on loopback. The callable verifies the exact emulator target, origin and Google test identity. The isolated Firestore rules deny all client reads and writes. Participant and moderator reads go through the callable.

The preview uses the existing discussion and message shapes and shares the message payload, preview and lifecycle logic. It supports sending a top-level message to the one allowlisted seed discussion with verified membership. It also supports a moderator's filtered audit lookup and removal of an eligible visitor-created message. A removal preserves the seed messages and later participants' messages. A message with replies or marks, or in a frozen discussion, requires a later moderation flow. Profile candidates and eligible discussions are explicitly flagged when seeding the isolated emulator.

### Remaining browser write families

| Current browser path | Required sandbox authorization before exposing the path |
|---|---|
| `prototype/js/main.js` profile registration, and profile and `prototype/js/values.js` edits | Enrollment builds normal-mode profiles in its own project. In sandbox, profile and Values edits require a current adoption and an atomic attributed update. |
| `createIssue`, option changes, and discussion/issue phase transitions in `prototype/js/main.js` | Use one server operation per change with adoption and lifecycle checks. Keep Analyzer output and publication tied to the same isolated project. |
| Message replies and marks in `prototype/js/main.js` | Keep the message's adopted actor and verify membership and target state. Record a private audit event in the mutation transaction. |
| Votes in `prototype/js/main.js` | Use a current adopted eligible member and freeze the accepted result under the shared vote logic. Resolve moderation without changing already-frozen results. |
| Tasks, assignments, subtasks, task notes and reactions in `prototype/js/main.js` | Recheck the existing lifecycle and actor-specific conditions on the server and attribute the mutation. |
| Assessed history, capture, corrections and pending review in the legacy fixture adapters | Keep fixture runners isolated. Public sandbox versions need their own authenticated, attributed operations and existing review checks. |

There is no production filter-by-date or bulk moderation path in this increment. The preview lookup is paged and supports account, display name, or synthetic profile. The seed fixture has three synthetic profiles and one discussion. The [9,150-profile history import preflight](D2-sandbox-history-import.md) is prepared separately. Applying that import and real Google OAuth configuration are later sandbox release work.

### Rehearsal

Use a fresh directory or emulator worktree. Do not supply a production snapshot. Run with Node 22 and the existing Firebase packages available in its parent `functions/node_modules`. Run from the repository root in PowerShell.

    $env:GCLOUD_PROJECT = 'demo-isr-sandbox'
    firebase emulators:exec --project demo-isr-sandbox --config firebase.sandbox-emulator.json --only 'auth,firestore,functions,hosting' 'node scripts/verify_d2_sandbox_emulator.js'

The rehearsal refuses non-loopback emulator environment variables before seeding. It uses synthetic Google identities and a separate normal-project sentinel to check store isolation. It exercises profile contention, renew and release, stale writes, audit privacy, idempotency, and moderator removal. The fictional map tests use example bounds. The real Bilim image and its reference points still need to be supplied before seeded geography can be displayed.

## Implementation status

- 2026-12-14. Implemented the approved emulator increment in PR144. The isolated Auth, Firestore, Functions and Hosting rehearsal passed. Verified concurrent adoption, expiry, stale request refusal, atomic message attribution, moderator-only audit access, scoped removal and independent Firestore project IDs. Hosting refused legacy scripts and configuration. Emulator processes were stopped.
- Node ran 482 tests, with 469 passing, seven skipped and six recurring E1 checkpoint failures. Python ran 412 tests with four skips. The real Bilim image, calibration, full history import, live Google configuration and the remaining write flows are separate. No cloud deploy or live datastore write.

## Approved read-only history increment

Search the eligible sandbox roster by numeric ID or part of a name and optionally filter to profiles with public membership. Page results with fresh adoption availability. After adoption, list that profile's actions and discussions. Resolve membership through microcommunity_members.user_id, microcommunities and issue_id to the discussion document. A participant entry alone grants no access. Preserve the 172 participant-only and 24 membership-only pairs without editing the source. A membership-only pair permits reading. Recheck the caller's active adoption and membership on each discussion page. Return only synthetic display fields. Keep imported discussions read-only, including for former participants. Preserve the existing flagged fixture's separate sending and audit checks. Exercise search, empty history, pagination, lease expiry, nonmembers, and isolation on a disposable loopback sandbox copy. No normal database or deployment.

### Verification and status

- Implemented in the local sandbox only. The original 24,953 documents were verified after reload. All 194 public documents connect to discussion IDs through issue_id. Of the 9,150 eligible profiles, 571 have at least one membership. A profile without membership can still view its own action history.
- After starting a separate empty Firestore test emulator on 127.0.0.1 port 18089 with the sandbox-only rules and project demo-isr-sandbox, set GCLOUD_PROJECT to demo-isr-sandbox and FIRESTORE_EMULATOR_HOST to 127.0.0.1:18089. Run node scripts/verify_d2_history_browse.js with functions/node_modules on NODE_PATH. Keep the imported sandbox on 8089 available for projection reads. Use a fresh disposable test process without an export on exit. The test copies only projected roster, public, membership, discussion and action fields. It uses synthetic messages for tied timestamp pagination and a participant-only negative case.
- Passed the disposable import test including expired and cross-account leases, write denial and empty history. The mobile-width Chrome check used a synthetic auth shim with the disposable Firestore. A separate callable smoke test against local emulated Google sign-in opened a member's 25-topic list and a five-message thread, released the lease and removed the temporary account. No normal store, live Auth, deployment or production data access.
- Full Node tests passed with 475 successes and seven skips. Python ran 418 with four skips. The real Bilim map, broader write flows and production sign-in remain separate.

## Approved participation controls

Participants can post, reply and toggle up to two different standard discussion reactions per message. Require emulated Google identity, a current exclusive adoption and ad-hoc public membership on every operation. Verify the selected thread, phase and target on the server. Use the shared message format and keep new activity under sandboxThreads, separate from the original documents. Never change original message text, marks, deadlines, totals, outcomes or parent links.

Use an account-scoped operation ID with a request digest. Commit activity and private attribution in the same transaction, including the adopted profile, verified account ID and display name, operation, affected path and time. Do not accept a client-supplied author. A successor adopting a profile cannot retract a previous visitor's reaction. Only the moderator claim may inspect private attribution and remove targeted visitor content. Redact removed post text while retaining its position and independent replies. Check the exact reaction creation before removal so an old operation cannot delete a replacement. Keep a private removal record.

Exercise the same controls against a disposable sandbox copy, including replay, denied access, stale leases, moderation and unchanged seed records. No normal mode, production access, cloud deployment, new moderator grants or real-account signup in this increment.

The author prefers extended deadlines and manual closure on the existing topics. For the 115 chat-phase discussions with original December 9 or 13 deadlines, use an ongoing sandbox discussion period until an adopted member with verified moderator privileges closes the discussion. Check the shared phase on each write and store the closure in sandboxThreads with a private audit event. A close stops posts, replies and reactions, leaves history readable and does not decide a vote, recalculate a result or transition an original issue. The 79 later-phase topics remain read-only. Replies reference the original or visitor post in the same topic. Sandbox reaction counts are independent of immutable historical marks.

### Participation verification and status

- Implemented in the isolated emulator after PR148. The existing browser entry point uses the same public membership and shared phase checks. Imported discussions keep their IDs. The original message list uses sandbox-only reaction counts and links replies by the original document ID. New posts use server timestamps and paged reads. The owner review panel is visible only for an authenticated account with the sandboxModerator claim. No account is elevated by the client.
- Rerun scripts/verify_d2_history_browse.js on an empty disposable emulator as above. It now copies projected issue phases too, checks eligibility across all 194 discussions and exercises two synthetic visitors, private attribution, invalid authors, expired leases, message replay, replies, seed and visitor reactions, withdrawal, replacement, removal, closure replay and refusal after closure. It verifies that removal preserves the second visitor's reply and compares original records before and after.
- The isolated test and mobile Chrome flow passed. The mobile test used a simulated moderator and a separate test database. The persistent runtime verified all original collection counts and a temporary non-moderator emulator identity opened a chat and released the profile. No live account provisioning or changes to normal mode.
- Four focused Node tests passed. Python ran 423 tests with four skips. The existing worktree's E1 unit quota reached 40 MiB after repeated runs. Local full Node runs had one then six E1 failures. No quota ledger or limit was reset.

## Issue creation and voting participation

The author approved sandbox issue creation and voting after PR149. Keep all imported profiles, discussion, membership, vote and result records immutable. Use the isolated project's callable, a verified Google test identity and an active adoption. Moderator privileges never stand in for membership or supply voting weight. Keep the account ID and display name in private audit rows. Validate fields and topic membership on the server and commit a request digest, attribution and the resulting state together. Bind replays to the original account and lease. A later adopter cannot replace another visitor's ballot.

Reuse A1 and L1 for option tally, weighted management support, tie handling, turnout and result calculation. Allow one current choice per adopted profile, changed only in an open vote. Require confirmation at the 30 percent management threshold. Finish only with sufficient turnout and a unique winner. Pin options, eligibility and positive legacy ISR weights for the vote. Never use browser-supplied weights, import an old ballot into a fresh vote, or recalculate a frozen result from later activity. No production, normal project, provider requests, rules changes or secret access. Test using a separate disposable instance and synthetic visitors.

### Approved scope and implementation plan

Prepare 76 empty sandbox voting rounds from the expired in-process issues. Reuse the two original labels and the verified public ISR map, never old support, votes or results. Store only in sandboxRounds. Require the original adopted membership on every request. These rounds use manual finish with the L1 thresholds. Both counted turnout and support to finish must reach 30 percent and there must be a unique winner. Moderator status grants no additional vote.

Offer follow-up creation on an existing public with a title, description, fictional city and optional proposed options. Inherit the public and frozen ISR map without new analysis. Do not present this as a newly calculated public. Support discussion, options, start and finish decisions and one changeable ballot per profile. For new follow-ups use the shared one-month and seven-day defaults and resolve deadline transitions on access in the local emulator. Prevent posts after expiry or the voting transition. Record private attribution for user operations and retain frozen results. No automatic reversal of dependent choices through message moderation. Verify against copied projections and activate only in demo-isr-sandbox after checks.

### Voting status and verification

- Implemented after PR149. ISR Owner was configured in the local Auth emulator only. Select Sign in with Google, choose ISR Owner and enable Profiles with an available ballot. Adopt a profile and choose a Voting topic. The profile's ballot is changeable by the same account until completion. Support for finishing is separate from the ballot. The moderator claim does not bypass either 30 percent test. Moderation of dependent issue and vote history requires a separate correction flow.
- To create a follow-up, adopt a public member, open the source discussion and select Create a follow-up issue. Enter a title, description, city and optionally one proposed option per line. The public can add options during chat. Start voting needs at least one option and 30 percent support. A follow-up's deadline is checked on opening or refreshing the round. An expired write is rejected. New follow-ups have no nightly scheduler in this local preview. No new relevance, expertise or Contribution calculation runs.
- The importer is scripts/seed_sandbox_rounds.js. Set GCLOUD_PROJECT to demo-isr-sandbox and FIRESTORE_EMULATOR_HOST to 127.0.0.1:8089 with the existing functions dependencies available on NODE_PATH. It validates by default. The authorized --create-only run verified all 194 source maps against 3,295 membership weights and all 76 voting options and maps. One atomic create batch was read back in full. Repeated execution verifies existing rounds without replacing votes. The original counts remained 24,953.
- For the disposable test on 18089 run scripts/verify_d2_history_browse.js on an empty emulator, then scripts/verify_sandbox_voting.js on that same test instance. Both passed. The second verifies a seeded round and a new follow-up, account checks, stale ballots, proposal, confirmation, deadline resolution, frozen results, attribution and an unchanged source issue. Mobile Chrome exercised ballot, creation and option submission on the disposable copy. The local owner browser check opened the actual ballot controls without submitting and released the profile.
- Six focused Node tests passed. The full clean test copy had 454 passes and seven skips. Its 24 Git evidence failures passed on rerun of all five affected suites from the Git worktree (35 passes). Python ran 423 tests with four skips.

## Approved sandbox ToDo and profile picker

After PR150, enable a ToDo board only for a sandbox round with a frozen approved winner. Keep historical issues, their task lists, weights, ballots and results untouched. Current sandbox choices contain labels without structured steps. Show the chosen option and let an adopted public member add a concrete step, an eligible assignee from the same public and an optional due date. Only the responsible profile may transfer an unfinished task, report progress and results, mark it done or reopen it. Track the completion time and show the public's completed count. Reopening a task does not reopen the vote.

Store tasks beneath sandboxRounds. Validate current adoption and public membership on every read and write, check task revision and owner in the transaction, and pair each change with a private visitor audit record. Reject client identity overrides, nonmembers, stale updates, invalid dates and writes before approval. Exercise the complete workflow on the disposable sandbox projection with two visitors. Keep the persistent sandbox free of demonstration votes and tasks.

Use the supplied Bilim map as a non-interactive illustration alongside the signed-in profile filters. Remove the place lookup and geography panel. Keep the map out of the signed-out and adopted views. Introduce Bilim as a small fictional city next to the larger city of Andim.

### ToDo verification and status

- Implemented after PR150. The approved-issue filter lists profiles with membership in at least one approved sandbox round. Members can add steps and assign a profile, including themselves. The responsible profile can save progress from 0 through 99 percent, report results and transfer responsibility. Mark complete sets 100 percent and records the time. Reopen returns to pending at zero and keeps the result note. Completing all tasks leaves the vote intact.
- Run node scripts/verify_sandbox_todo.js after the two disposable history and voting scripts above, with the same 18089 target. The test covers eligibility, assignment, malformed inputs, lease expiry, duplicate operations, stale revisions, cross-topic access, transfer, completion, reopening, audit privacy and frozen records. It passed on the disposable copy. Mobile Chrome passed creation through reopening and clearing on release.
- Verified the supplied 5942 by 2591 Bilim image against its source and checked signed-in visibility through the local Auth chooser. Function reload initially timed out under test load. A fresh reload and authenticated profile query passed. The persistent sandbox retained all 24,953 imported documents. No demo task or ballot was inserted there.
- Local Node suite passed with 479 passes and seven skips. Python ran 423 with four skips. No normal-project access or production deployment.

## Adoption filters and optional map search

The author superseded the illustration-only requirement for profile adoption. Keep the supplied image visible after sign-in. Default Use Geo to off. While enabled, start at the center with a 1 km radius and support a 0.1–5 km slider in 0.1 km increments. A click or tap moves the center. Show the current marker and radius on the responsive map. Combine the map with gender, age range, profession, existing name/ID and membership filters before paging. Turning off Use Geo removes its restriction. No place lookup or outside tiles.

Use each profile's one synthetic home, not a job or other property. Apply an inclusive Haversine cutoff on the server. Do not return coordinates, birth dates, job records or private fields to the browser. Age means completed years on the current Europe/Zurich date. Profession matches a case-insensitive substring of any recorded job.

The supplied map folder includes a local OSM extract but the JPEG is not georeferenced. A similarity fit of the OSM primary road lines to the drawn road network uses the 5942 by 2591 pixel image, with positive east and south rotated clockwise about 20.05 degrees at 0.93651 pixels per metre. Reference point 47.595 N, 7.62 E projects to (3314.69,1213.36). Independent checks against visible local river nodes and residential streets gave median distances to matching features of 0 and 2.4 pixels respectively. This is an approximate illustration calibration. Do not treat the smaller OSM export bounds as the image edges. Verify distance and filter intersections on synthetic data, rapid slider updates and touch-sized layouts, in the isolated emulator.

### Filter verification and status

- Added the controls to the signed-in picker. One bounded, paged projection builds an in-memory index per sandbox database and calendar day when a demographic or radius filter is first used. The roster's indexed fields are fixed in this increment. Adoption availability and voting/ToDo eligibility are queried separately. A first search may take several seconds while the index is built.
- All 9,150 profiles have the required fields and exactly one home. At the default center, 0.1 km selected zero homes, 1 km selected 7,349 and 5 km selected 9,150. Compared the first two pages against a separate scan of projected home distances. Checked combined gender, birthday, job and ID queries and changed the center. No coordinates or birth dates were returned. The radius overlay clips at the image boundary. The actual distance filter still uses the full radius.
- Nine focused Node tests passed. Desktop and 390-pixel browser checks passed pin movement, range extremes, age and profession inputs, clearing and layout. The real local emulator sign-in verified the map, filtered results, paging and sign-out. The standalone runtime requires functions/geo.js alongside isr.js and lifecycle.js. Added that existing helper and rechecked the authenticated flow. No normal database or live Firebase operations.

## Approved end-to-end sandbox verification after PR154

Use the existing disposable projection only, with loopback 18089 and
demo-isr-sandbox enforced before initialization. Exercise competing adoptions,
two signed-in browser sessions, discussion, replies, marks, owner moderation,
follow-up discovery, confirmation at 30 percent ISR, voting, assignment,
progress, completion and release. Compare imported document identity and
update times on the read-only source before and after. Fix reproducible
interaction defects and rerun. No normal-mode access, provider calls, rules
changes, persistent writes or automatic promotion of test activity.

### Journey verification

Run the three disposable scripts in order as documented above. Then run
node scripts/verify_sandbox_journey.js with Playwright and the functions
dependencies on NODE_PATH and SANDBOX_CHROME set to a Chrome executable
(or use Playwright's bundled Chromium). The test refuses other projects
and ports. It uses two browser contexts, a synthetic Auth and callable
bridge to the real sandbox handlers and a separate Firestore emulator.
Static files come from the branch. No browser HTTP request leaves the harness.

The two members individually fall below 30 percent and together exceed it.
They compete for a lease, adopt distinct profiles, create and discover a
follow-up, reply, react, moderate, cancel and confirm both thresholds, vote,
create and transfer a task, complete, reopen and complete again. The test
checks private attribution and release on desktop and mobile. This does
not test live Google OAuth or hosted callable transport.

Reproduced and fixed three UI failures. Refresh missed new issues, a draft
reply became a top-level post on refresh, and subsequent task creation
silently selected the first member. Refresh now reloads history and phase,
retains a same-topic reply target and defaults new assignments to self.
No change to the frozen ISR map, original records or server permissions.

All three disposable prerequisite scripts and the two-browser journey passed.
The 24,953 imported paths and update times had the same SHA-256 before and
after the browser test. The separate count check confirmed 9,150 eligible
profiles. Node passed 481 with seven skips. Python ran 439 with four skips.
Backed up the local sandbox script and verified its served hash on 5018.
The disposable emulator was stopped. Refresh is manual. No push notifications
or general rollback of dependent votes and tasks are implemented.
