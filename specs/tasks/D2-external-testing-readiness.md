# Stage 3A · Can an external visitor use Bilim safely?

**Decision — keep the integrated preview local.** Approve offline identity and
access work next. External release, cloud resources and billing need a later
decision. This audit covers merged PR179 at `b3f19a5`. Stage 3A here means
external testing. The earlier numbered stages in the [prototype migration](D2-prototype-migration.md)
describe restoring the original interface.

## What the visitor would experience today

The visitor can complete the full journey on a local copy. The original
interface, map, adoption filters, MR1, conversations, vote, tasks, review and
future weights can stay. The gap is between that interface and a service that
can recognize a returning person, protect real names and support several
visitors reliably.

* A local visitor who signs back in after a server restart gets a new test
  identity. Their old vote can remain correctly locked to an owner the new
  session cannot prove it represents. Google sign-in must restore the same
  sandbox account across sessions. An expired lease still needs reacquisition.
* The emulator callable can verify a test Google identity and lease, but it
  does not expose the full integrated workflow. Deploying the old sandbox
  directory or swapping the sign-in button alone would lose features.
* With profile switching, a visitor could act as multiple members in one
  round. Ownership is checked for a given profile. It does not establish
  one participating profile per real account per round. For example, two
  separate 15% support decisions could reach 30% through one visitor.
  This is a design consequence of the current simulation, not a change
  to the 30% rule. See the proposed trial policy below.

The [operating modes](../../docs/ISR-MVP-Operating-Modes.md) remain binding.
The sandbox uses only the synthetic graph, Bilim image and off-map Andim.
Normal mode starts blank in its own environment. The legacy project is not
an external sandbox target. Keep [PD-5](../decisions/PD-5-gisr-and-access.md)
unchanged. No general reputation or Contribution-based login gate.

## Evidence and release blockers

Paths and line numbers refer to the audited commit. Evidence labelled
**prior** comes from the existing local rehearsals, not a cloud test.

| Boundary | Evidence | What must be true before invitation |
| --- | --- | --- |
| Application package | `scripts/stage2/server.js` assembles the integrated interface and serves 25 assets locally. `firebase.sandbox-emulator.json` points to the separate static picker and a Functions source under `functions/sandbox`. A literal relative-import walk from its index found 12 distinct files outside that source, including the rubric and shared ISR code. | Package the tested UI and its required server dependencies together in a clean build. Include only approved client assets. No workspace fallback, emulator tools, local grants, test identity endpoint, legacy Firebase config, provider credentials or unneeded services. |
| Sign-in and sessions | `scripts/stage2/server.js:114–195` generates random test identities, uses an eight-hour process-local visitor map and an HTTP-only, same-site cookie. `scripts/stage2/session.js` uses local enter, identify and exit. A local moderator grant is a file on the host. | Real Google authentication for the dedicated sandbox. Restore identity from a verified session after reload or restart. Handle revoked and disabled accounts. No roles from a browser field, display name or local file. Keep local simulation in a separate build. |
| Entry points | `functions/sandbox/index.js` accepts the emulator target and exact local origin only. It calls `makeSandbox` without the reader adapter. `functions/sandbox/operations.js:381–425` gates dashboard, Profile edits, MR1, Contribution and corrections on that adapter. The full directory also requires it. | One shared authenticated command path for the integrated UI. Compare every enabled command and response against the local version. Deny unlisted commands and avoid exposing earlier audit or mutation paths as an alternative. |
| Isolation and permissions | `firestore.sandbox-emulator.rules` denies direct client access. Root `firebase.json` and `firestore.rules` are different, legacy settings. The project checks in `join-cutoff.js`, `mr1-engine.js:62–68`, review and moderation deliberately pin the demo target. | Keep strict local guards. A separately reviewed external build must pin its own sandbox Auth, project, database, service identity, origin, routes, storage, caches and backups. Fail before any data access on missing or conflicting settings. Reject emulator variables in an external process. Test cross-project refusal with two dummy targets only. |
| Adoption | `operations.js:43–123` checks issuer, audience, Google provider and name, atomically binds account and profile, rejects a second live lease and matches the requested lease. The 30-minute renewable lease is authoritative. A visible preview renews every ten minutes. | Preserve this transaction and the real account UID across tabs and instances. Bind each operation to the current adoption. Test release, expiry, offline tab, stale action, account change and simultaneous reacquisition. Displayed availability is advisory. Sign-out must end the session even if release fails. |
| Real attribution | The current server supplies a synthetic visitor name. `scripts/stage2/moderation.js:9–86` extracts a local reference from that name and expects a 24-character visitor filter. Passing through a Google name would not make restricted lookup work. | Store a stable account reference plus the display-name snapshot from trusted sign-in for each change. Resolve current and historical names in an owner-only view. Distinguish equal names. A display name is an account label, not proof of legal identity. No email, token or real name in public data, downloads or routine logs. |
| Moderation and correction | The local audit uses a 25-row page and limits exports to 500 rows with a 5,000-row scan bound. Existing targeted corrections protect later revisions and frozen results. `scripts/stage2/profile.js` retains previous and replacement values in private receipts. | Test participant denial at the service, audit access to restricted exports, keep default exports redacted and establish retention for free text, receipts and backups. Hiding a post does not erase retained originals. Document explicit handling for unsupported reversals and dependent work. |
| Vote and review integrity | `functions/sandbox/rounds.js:195–220` checks profile-specific ownership. `functions/sandbox/contribution.js:118–185` checks moderator, source membership, completion evidence and task state. Review currently requires adopting a member. | Decide the role-switch rule for the external trial. Prevent self-approval using the completion account as well as the synthetic actor. Ensure an eligible independent reviewer can act when profiles are occupied. Do not give a reviewer a participant's vote. Preserve Join cutoff, ISR weights, 30% rules and frozen outcomes. |
| Concurrent users | Watches, versions, pending confirmations and queued round work use local memory in `scripts/stage2/signals.js`, `server.js` and `operations.js`. | Persist or reconstruct authorization and confirmation state. Test two service instances, replay, lost replies, out-of-order updates, session revocation, restart and refresh. Keep transactions and receipts authoritative. Bound long polls, work per visitor and shared throughput. |
| Visitor data | A new holder inherits the synthetic profile and shared edits. Directory entries expose synthetic age and profession. The integrated picker returns all matching entries. | Explain what other holders will see before adoption. Keep the real account private. Warn against entering personal data in Values, profile edits or messages. Preserve the original directory experience while limiting repeated bulk transfers. |
| Recovery | **Prior:** 24,953 imported documents and local recovery of 25,035 records were verified. The latter included 76 rounds and six adoption/lease records. A prior abrupt shutdown had no newer export. | Start any external rehearsal from the approved synthetic baseline. Never copy local leases, test roles, visitor changes or private logs to an external seed. Demonstrate recovery of later edits from a separate checkpoint and journal. Roll back UI independently of data. |

## Resource decision before hosting

The [Firestore free allowance](https://firebase.google.com/docs/firestore/quotas)
covers one eligible database per project, 1 GiB stored, 50,000 reads, 20,000
writes and 20,000 deletes per day, and 10 GiB outbound per month. Daily
quotas reset around midnight Pacific. These are planning limits, not
observations of a live project. See [billing by operation and index reads](https://firebase.google.com/docs/firestore/pricing).

| Scenario on the full roster | Lower bound or planning implication |
| --- | --- |
| First directory query on a cold instance | 9,150 eligible user documents. The daily in-process index in `functions/sandbox/profile-filter.js` can serve subsequent searches, but another cold instance starts again. Lease and filter reads are additional. |
| One successful independent Check followed by Create | 18,300 user reads. `scripts/stage2/independent.js:86,163` calls `mr1-matching.js` twice. `functions/mr1-engine.js:62–74` fetches all eligible users both times. Create checks the population again for consistency. |
| One cold directory plus two such issues | 45,750 reads, or 91.5% of the daily allowance. At most 4,250 remain before title queries, Values and review reads, dashboard activity, joins, messages, retries, index reads or other visitors. Three such issues alone reach 54,900 reads. |
| Initial seed plus empty rounds | 24,953 + 76 = 25,029 writes before operational metadata. At least two Pacific quota days. If later approved, plan 15,000 then 10,029, reducing each batch for measured use. Keep access closed, journal each create, verify all content by path and typed fields, and open only after full reconciliation. |
| Storage and network | No verified external size. Export files cannot predict document plus index storage. Measure seed, index, overlay, private receipt and growth requirements, projected egress and recovery costs before proposing a cloud load. No index changes here. |

**Recommendation.** Keep matching exact. Prepare an immutable, versioned,
server-only projection of the approved synthetic inputs and use it for both
directory search and MR1. Separate changing leases, reviews and edits. Validate
the current population version and day during publication and reject stale
drafts. Do not just remove the second check. Benchmark cold loads, cache
invalidation, large publics, title lookup, repeated short searches and
concurrent requests. Compare all selected IDs, R/E/C inputs, weights, ordering,
Join effects and frozen results with the current implementation. If caching
cannot meet both parity and budget, stop before external rollout.

Deploying [Cloud Functions for Firebase requires Blaze](https://firebase.google.com/docs/functions/get-started).
A free usage allowance does not guarantee zero cost. [Budget alerts alone do
not stop service](https://firebase.google.com/docs/projects/billing/avoid-surprise-bills).
Keep the current stage offline. Before choosing a host, compare a separately
operated trusted server with the Firebase-hosted option, including who operates
it, authentication, cost limits, privacy, downtime and recovery. Neither route
is approved. Do not expose localhost emulators, use the legacy project or move
privileged operations into the browser to avoid hosting costs.

## Proposed implementation plan for approval

### 3B.1 · Next increment, offline only

1. Freeze the integrated command list and public response shapes. Separate
   identity verification from the existing domain handlers and compose the
   full reader adapter once. Keep the existing local visitor flow available.
   Build separate local and prospective external packages with an explicit
   asset allowlist, no general-purpose legacy hosting tree and no privileged
   code in the client.
2. Use synthetic identities in a disposable test environment. Exercise
   authenticated account → adoption → profile → issue → participation →
   review through the same interface. Reject anonymous, expired, revoked,
   wrong-project, missing-name and non-Google identities before roster
   access. Test an optional invitation gate with synthetic accounts only. Include same-name accounts, renamed accounts, returning
   visitors and a session restart. Use only synthetic names.
3. Implement the restricted account/name lookup against mock records, test
   redacted participant responses and filterable audit receipts, and require
   fresh role authorization for exports, corrections and reviews. Record
   author, affected synthetic profile, timestamp, operation and target without
   trusting client identity fields. Preserve previous records and report
   unresolved dependencies. No hard deletion without a separate retention policy.
4. Deliver the command-by-role test matrix, clean build manifest, offline
   quota measurements and any remaining decisions. No real Google setup,
   cloud calls, new infrastructure, security rules changes or deployment.
   Stop for review.

### 3B.2 · Authentication design and permission gates

After 3B.1 acceptance, prepare the exact sandbox-only configuration, owner
role provisioning, callback origins and role removal process for approval.
Use [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin)
in the top-level host, keeping credentials out of the original interface
frame. Verify [Firebase ID tokens](https://firebase.google.com/docs/auth/admin/verify-id-tokens)
against the designated project and handle [revocation](https://firebase.google.com/docs/auth/admin/manage-sessions)
explicitly. Never accept [emulator identities](https://firebase.google.com/docs/emulator-suite/connect_auth)
in that build. Bind short-lived sessions to the account, renew and revoke
safely, restrict cookies to secure HTTPS, check origin and request
authenticity, and validate frame source and allowed messages. Separate
visitor, reviewer and owner permissions. Keep client database access
denied. [Server SDKs bypass client rules](https://firebase.google.com/docs/firestore/security/get-started),
so authorize each command on the server and scope the service identity
to the one sandbox project. Actual provider activation remains a separate
owner-approved action.

### 3C · Multi-user rehearsal before invitations

| Exercise | Acceptance result |
| --- | --- |
| Two users select one profile concurrently | One holder, one refusal. An old tab cannot renew, release or mutate the new holder's lease. |
| Same user, two devices, expiry and restart | Restore a valid binding or require readoption. No double profile or duplicated mutation. Sign-out and revocation stop stale actions. |
| Public member and outsider | Only authorized members see restricted details or act. Join remains open under the existing MR1 eligibility rule until voting support begins. No client-supplied user, name, role or weight is authoritative. |
| Sequential profiles, support, vote and review | Exercise the selected trial policy, preserve one ballot per profile, test both sides of 30%, deny unauthorized assessment and preserve the frozen winner. Earlier publication remains unchanged after review. |
| Privacy, audit and correction | A moderator can identify the correct account after a rename. A participant cannot see the real identity or export private evidence. Conflicting later edits survive. Support removal and redaction only where dependencies permit. |
| Identity, database and mode separation | Reject mixed credentials, emulator variables in an external package, wrong origins and mismatched project identifiers. No normal resources, AI endpoints, remote map requests or legacy client writes. |
| Cost, availability and recovery | Simulate a first cohort of five visitors and a moderator including at least two full Check/Create journeys. Account for cold instances, replay and background refresh. Set a proposed 20% reserve on each applicable allowance, including seed or cleanup days. Degrade safely before exhausting it. Verify recovery after later edits and rollback with a second active instance. |

Keep the local role-switch exercise as a regression test. The full-roster
acceptance run must also cover large memberships and real history shapes.
Use a failure drill with the quota gate closed. No write should be reported
as saved until its receipt is durable. Retain safe release and recovery access.

### 3D · Go/no-go packet, no infrastructure approval implied

Present a host choice, actual cost and resource estimates, a hard stop or
explicitly accepted cost exposure, dedicated target and service permissions,
exact rules/index/configuration diffs, consent and deletion policy, operator,
recovery drill, rollback, invitation and incident procedures. An outage
must never redirect to another database. Keep real onboarding closed until
the owner separately approves the specific environment, authentication,
data load, deployment and invitations. Verify the owner-approved setup
with two distinct Google accounts before inviting anyone else.

### Decisions to reserve for the author

* **Trial access.** Recommend an initial invitation list of five testers
  plus the owner. Opening to all Google accounts remains the intended
  sandbox mode. A temporary trial restriction needs approval.
* **Voting independence.** Recommend binding an account to one participating
  profile per round when it first supports a transition or casts a ballot.
  Releasing a profile would not clear that restriction. Keep profile ownership
  and the ISR formulas. The local exercise can still simulate several people.
  Require someone other than the task performer to review it. If nobody qualifies,
  leave the review pending and explain why.
* **Hosting and personal information.** Choose after measured costs and
  disclosure/retention proposals are available. No decision is needed for
  the offline adapter.

## Status log and limits

2026-12-28 · Stage 3A audit only. Reviewed source, approved decisions,
pinned [history rehearsal](D2-sandbox-history-rehearsal.json), prior
[access verification](D2-sandbox-access.md) and integrated journey evidence.
On the merged revision, generated the local interface bundle in memory,
inspected package dependencies and checked the correct emulator target plus
five missing or mismatched configurations. Mock operations refused an absent
actor, wrong audience, wrong issuer, wrong provider and empty display name.
The callable composition refused the integrated directory request as expected.
These checks exercised configuration and actor validation, not real token
verification. Prior `scripts/stage7/transport.js` tested emulator sign-in,
origin, profile lookup, adoption and release. It did not run the full
Google-authenticated journey.

Node passed 486 tests with 7 skipped. Python passed 437 with 4 skipped.
No fresh browser, cloud, IAM, load, security penetration or real-account test
was performed in this stage. No live configuration, Firebase data, credentials,
scheduled jobs or normal-mode services were changed. No model requests or
tokens were used. Values regeneration remained disabled. Await approval for
3B.1.

2026-12-28. PR180 merged. The owner authorized the offline increment.
[Stage 3B.1 results](D2-offline-account-access.md) include the role matrix,
build manifest and population read comparison. Stop before 3B.2.

2026-12-28. PR181 merged. The owner authorized 3B.2. The [full roster rehearsal](D2-population-comparison.md)
and [external configuration and cost proposal](D2-external-sandbox-proposal.md) are ready for review.
No cloud changes were made. Next rehearse the multi-user and quota limits offline.

2026-12-28. PR182 merged. The [Stage 3C offline cohort](D2-sandbox-cohort.md)
exercises the proposed trial controls and fallback. Infrastructure and live
authentication remain on hold. Trial voting and independence settings still
require an owner decision for external use.

2026-12-29. PR184 merged. The [Stage 3D decision](D2-sandbox-decision.md) keeps access closed and lists the offline work required before another decision. No external activation approved.
