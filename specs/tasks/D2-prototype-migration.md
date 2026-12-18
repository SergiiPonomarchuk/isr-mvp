# Proposed migration to one ISR interface

**Status — Stage 1 approved after PR156. Stage 2 and subsequent work await approval.**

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
