# Stage 3S | Bilim external testing decision

## Approved review

Review the [3R result](D2-sandbox-reliability.md), the current trial
package, [3N gates](D2-sandbox-readiness.md#recommended-order) and
[proposed controls](D2-sandbox-trial-controls.md) offline. Reconcile
security, remaining work, infrastructure, costs and the sequence of
approvals before external testing. Rebuild and inspect the package
without starting a service. Use the recorded pricing assumptions only.
No deployment, provisioning, rule changes, live checks, login, provider
calls, invitations, normal-mode access or Values automation.

## Decision on 2026-12-31

**Continue offline. Keep external testing closed, including the first
two-account session.** The six-reader hour passed. The first blocker is
how two invited people could reach the app privately and establish
verified sessions. Today's package accepts only local synthetic logins.
The proposed private service has no agreed browser route. Neither an
open endpoint nor a tunnel to the workstation is authorized.

Retain the [3D audience](D2-sandbox-decision.md#proposed-decisions-reserved-for-the-owner)
as a proposal only. Start with the owner and one other consenting adult.
Limit the later pilot to four supervised Bilim windows in one month,
at most five invited testers plus the owner. Use one active tab per
person and separate Pacific days. Keep the existing interface, original
archive, local preview and fallback. No public registration, normal-mode
data, model calls or scheduled Values work.

## What passed and what remains

| Evidence | Boundary of the result |
| --- | --- |
| [3R](D2-sandbox-reliability.md) ran six simulated participants in one discussion for 3,626.695 seconds across two processes. All 9,150 profiles loaded. No lock timeouts or ledger difference. A refused draft survived refresh and one manual retry created one message. | Chrome and authenticated HTTP with synthetic identities. Drafts live in the authorized view and clear on expiry. Test real devices, sleep, slow connections, mobile layout, keyboard use and reauthentication before a wider trial. |
| 234 successful watches and 24 renewals. The timed run denied 24 expired renewals and 24 old views. Logout blocked the other worker. | New synthetic logins required process restarts. No external sign-in, identity outage or hosted proxy was exercised. |
| [3O](D2-sandbox-package.md) verified round #53 with #4186 and #3976 at 36.7826% turnout. Switching profiles could not add a second ballot. The winner needed a manual task. A separate eligible reviewer approved it. 3R also published a 243-member Bilim public. | Keep the 30% rules, Join cutoff and account lock from first committed support or ballot. [Only 7 of 76](D2-sandbox-readiness.md) original rounds can reach threshold with two optimally chosen people. Preselect #53. Never grant reviewer rights automatically. Leave review pending without an eligible reviewer. Matching uses offline test inputs. |
| [3P](D2-sandbox-privacy.md) verified 24,953 original documents, 194 publics, 3,295 membership scores and 76 voting origins. A missing later receipt blocked restore. Repeated withdrawal preserved a later edit and frozen results. | Known synthetic records and a trusted later journal. Provider records, downloaded copies and physical backups remain outside that proof. The 3R fallback used identical application bytes. A distinct earlier release and a full post-roster restore still need proof. |

### Package review

Rebuilt [trial mode](../../scripts/stage3/build.js) to an empty temporary
directory with port 15169. Compared the SHA-256 of manifest.json with
both retained 3R manifests. All three matched
`9f8c7f9971faa4e3c73182b23cfb4254ff7431626de94718104d028f9614fc35`.
Recomputed every declared file digest, covering 25 assets and 56 server
files including eight Stage 3 modules (7,299,268 bytes together).
The generated lock omitted the direct GenAI package. Counted 35 unique
[commands](../../scripts/stage2/service.js) across visitor (5),
participant (23), owner (5) and reviewer (2). Login and logout need
separate coverage. This checks application files only. Pin and inspect
the dependency lock, base image, build provenance and final image digest
independently before release.

## Security and infrastructure gates

The [3D controls](D2-sandbox-trial-controls.md) remain proposals.
Keep the [candidate](../../scripts/stage3/candidate.js) locked to
`demo-isr-sandbox`, loopback HTTP, the disposable emulator and synthetic
assertions. Never relax those checks to make a hosted build run.

1. **Reachability.** Draw the full private HTTPS path from both browsers
   through platform authentication to the app and Google callback. Identify
   who authorizes each hop, the exact assigned URL, trusted host forwarding,
   callback, authorized domains and costs. Internal ingress with IAM alone
   leaves the remote browser path unresolved. A platform login cannot supply
   the app's invitation or role. Any change to ingress, public invocation,
   intermediary or origin requires a new decision.
2. **Asset and login boundary.** The local service answers allowlisted
   GETs before identity resolution, including `/frame`. It checks an HTTP
   host and its CSP is for local files. For an external build expose only
   the consent and sign-in shell before login. Gate the work frame and
   private assets. Scope any sign-in helper exception to the top window.
   Preserve the opaque frame, restricted messaging, no-store responses,
   exact origin, JSON and per-session CSRF validation. Never pass identity
   tokens, private attribution or grants to the frame.
3. **Identity.** [Account checks](../../scripts/stage2/account.js) consume
   a verifier result. Implement a separate trusted verifier and one-use
   challenge. Validate signature, issuer, audience, provider, recent sign-in,
   expiry, revocation, active UID and verified display name. Fail closed
   on unknown status. Require enabled invitations by stable UID. Use
   `__Host-bilim` for 15 minutes with Secure, HttpOnly, SameSite=Strict,
   Path=/ and no Domain. Clear transient tokens. Keep the renewable
   30-minute adoption independent. Check policy epoch, lease and role at
   transaction and disclosure time. Logout and withdrawal must invalidate
   sessions, pending confirmations and watches across revisions even on
   failed release. Test every command, including owner-only export and
   independent review, with valid and denied roles.
4. **Isolation.** Proposed new project `isr-bilim-trial-01` in
   `us-central1`, Native Standard `(default)`, deny all direct client
   access, Google-only Auth and private registry `bilim/app`. Confirm
   availability, region, project number, database, OAuth settings, billing
   and backups independently. No inherited aliases, shared credentials or
   root deployment configuration. Review each of the eight proposed
   `bilim-runtime` permissions against necessary operations. Client rules
   cannot restrict privileged server calls. Enforce allowed paths, fields,
   immutable imports and operator-only grant writes in the server. Separate
   loader, deployer, access administrator, reviewer and recovery authority.
5. **Index and maintenance gap.** Parsed the 14 proposed field overrides.
   None covers the [expiry queries](../../scripts/stage3/session-limits.js).
   Include ascending `until` at COLLECTION_GROUP scope for `pending`,
   `topics` and `views` in the next proposed diff. Verify the ordinary
   `sandboxWorkerSessions.until` query too. Propose exempting
   `sandboxRoster.body` from indexing because [loading](../../scripts/stage3/projection.js)
   uses a bounded collection scan and checks IDs and digest. Retain required
   membership, timestamp and eligibility indexes. Prove query support,
   index costs and result parity privately before opening. No rules or
   indexes changed.
6. **Capacity.** Proposed private Cloud Run `isr-bilim`, request billing,
   1 vCPU, 2 GiB, min 0, max 1, concurrency 16, timeout 180 seconds.
   Serialize expensive scoring. Six simultaneous 90-second watches leave
   ten request slots before other work. Three allowed watches per account
   could demand 18. Enforce a trial-wide bound with room for logout and
   recovery, and test it under reconnect load. Bound unauthenticated
   requests, bytes and login attempts before database work. The existing
   12 starts per account per minute applies only to watches. Test cold
   start, overlapping revisions and shutdown. Sampled 483 MiB combined
   worker RSS and 128 CPU seconds exclude emulator and browser costs.
   They do not establish hosted limits or billable time.

## Recalculated operating limits

Use one ledger across revisions per project, database and Pacific day.
The 40,000 / 16,000 / 16,000 ceilings include 200 of each for recovery.
Keep uncertain work charged. Close on measurement drift. Reconcile
startup, rejected work, policy reads, retries, index reads, admin activity,
cleanup and other clients with actual service usage before further work.

| Guided Bilim workload | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| Ordinary day capacity | 39,800 | 15,800 | 15,800 |
| Measured 3R hour | 20,829 | 2,062 | 12 |
| Ordinary balance after one hour | 18,971 | 13,738 | 15,788 |
| Four equivalent windows on different days | 83,316 | 8,248 | 48 |

Two such hours need 41,658 reads, exceeding ordinary capacity by 1,858.
The measured 44.4% read reduction over 3Q includes a different traffic
pattern. First directory reads fell from 9,164 to 106. Keep large
[Andim publication and Join](D2-andim-publication.md) on a separate
approved day. The hour excludes them, actual authentication and live billing.

### Closed load and teardown

- The rehearsal loaded 15,803 cohort records and 92 roster chunks.
  The proposed full target restores the 9,150 historical vector records
  and adds 76 fresh round overlays. **24,953 + 92 + 76 = 25,121**
  before marker, grants, ledger and journals. The earlier 25,029 estimate
  omitted the new roster. Keep historical records immutable. No external
  loader has been approved.
- Create only, using pinned IDs and typed digests. Day one allows up to
  15,000 creates and their read-backs. Day two would need 10,121 more.
  Reading those and separately checking the entire target takes 35,242
  reads, leaving 4,558 before other work. Reuse the full scan for day-one
  reconciliation or shift work to another closed day. Journal every
  confirmed create. Stop on unexplained existing data or mismatches.
  Publish the generation marker last after all checks.
- The earlier raw projection plus encoded chunk bodies gives
  216,580,057 + 2,467,228 = 219,047,285 bytes (208.9 MiB). This excludes
  round overlays, document overhead, indexes, activity and backups.
  Require measured database storage including indexes below 0.8 GiB and
  projected monthly Firestore egress below 8 GiB. Measure browser traffic
  separately, including repeat asset loads and cold directory responses.
- Four identical hours plus one full load and one read-back per record
  would start at 108,437 reads, 33,369 writes and 48 deletes. Extra
  checks, recovery and cleanup add to these totals. Removing the base
  alone would need at least two closed Pacific days. Inventory every
  child collection, export and backup and verify completion independently.

### Illustrative cost only

Reuse the [3D Iowa assumptions](D2-sandbox-decision.md#illustrative-month-in-usd)
for comparison. No current quote, billing entitlement or spend approved.

| Monthly assumption | With modeled compute and registry credits | Without those credits |
| --- | ---: | ---: |
| 30 active instance-hours including startup and watches, 100,000 requests | $0 | $3.172 |
| Two images, 1 GiB-month total | $0.05 | $0.10 |
| 2 GiB internet transfer to Europe | $0.24 | $0.24 |
| Seven daily 0.5 GiB backups | $0.105 | $0.105 |
| Eligible default database within allowances and six Google accounts | $0 | $0 |
| **Rounded total** | **$0.40** | **$3.62** |

A 0.5 GiB restore adds roughly $0.10 plus temporary storage and checks
under those same assumptions. Private browser access is **unpriced**.
Requote region, credits, identity, database, network, backups, builds,
registry, scanning, logs, monitoring and taxes before committing. Open
watches can keep the service active even with low CPU. The older 720-hour
sensitivity case was about $70 for compute alone. Proposed responses
are reconcile at $1, suspend new work at $3 and close at $5. The higher
scenario already crosses the suspension threshold. Alerts can lag.
Require operator closure and a separate approved tolerance.

## Activation checklist in order

All boxes remain open. Merging this report authorizes none of them.
Record the operator, time, target, immutable version, evidence and
decision for each gate without secrets or personal fields.

- [ ] **Offline release review.** Resolve the private path and security
  gates above with synthetic tests. Provide a reviewed image and dependency
  inventory, two different compatible versions, exact IAM and index diffs,
  projected cost, monitoring, closure controls and restoration drill.
- [ ] **Operator and participant terms.** Name an incident lead, deputy,
  independent reviewer and private contact. Approve location, trial rules
  and [notice](D2-sandbox-trial-controls.md#participant-notice-for-review).
  Explain shared edits, private attribution and possible linkage of frozen
  results to synthetic profiles. Avoid promising anonymity. Obtain consent
  before identity collection. No research reuse without a separate decision.
  Confirm the proposed two-working-day acknowledgement, purge of identifiable
  trial data, exports and Auth accounts within 30 days of closure and backup
  expiry within seven more days. Resolve any longer provider log retention
  before promising deletion.
- [ ] **Project and billing approval.** Confirm exact new identifiers,
  cost tolerance, alerts and private route. Reject any existing data,
  unexpected credential, alias, public grant or normal-mode reference.
- [ ] **Separate authentication and private deployment approvals.**
  Check assigned origins, callback, denied direct access, runtime identity,
  restricted service, image digests, redacted logs and operator shutdown.
  Prove rollback to the previous image against the same ledger and data.
- [ ] **Separate load approval.** Verify empty target, pinned source,
  quota, create journal, full read-back, all 76 origins, roster digest,
  query plans and measured sizes. Test restoration privately. Reconcile
  later receipts and apply an independently protected withdrawal register
  before access. Block on any gap. Verify later edits, exact frozen results,
  no old sessions, no withdrawn content and zero changes on repeat purge.
- [ ] **Private two-account approval.** Test the actual access route,
  unknown-account denial, competing adoption, expiry, revocation during
  work, old tabs, dropped connections, participation and #53. Deny the
  ordinary visitor management and review rights. Test the review grant
  separately. Remove the second grant and prove access stops.
- [ ] **Window approval.** Approve named audience and dates only after
  all prior gates pass. Before opening verify backup, budget, roster,
  operator availability and emergency exit. Close on identity or data
  mismatch, unexpected charges, missing telemetry or quota uncertainty.
  Stop admission, drain work, end watches, revoke access, preserve
  redacted evidence and reconcile before any separately approved reopening.
- [ ] **Closure.** Sweep expiry before and after windows and within
  24 hours on idle days. The worker exposes a bounded routine with no
  installed schedule. Closing the ledger can block cleanup. Provide a
  budgeted operator path that works while visitors remain blocked. Verify
  each group independently even after an empty page. Retain denial markers
  until replay is impossible. Confirm removal across copies, revoke
  temporary permissions and reconcile final costs.

## Recommended Stage 3T

Test the browser and server access contract offline with synthetic
assertions and a mock private gateway. Keep the disposable candidate
unchanged. Require only the sign-in shell before authorization, rejection
of wrong targets and replayed challenges, full command and role coverage,
revocation across two workers and a usable logout under watch pressure.
Return a pass/fail matrix and remaining approval decisions before any
infrastructure work. Real identities, cloud resources and invitations
remain out of scope.

## Status log

2026-12-31. PR200 merged at 2c5d2d8. Rebuilt the application without
starting it, verified its manifest and files, compared proposed controls
with packaged queries and recomputed day and month scenarios. Windows
suites passed 541 Node and 443 Python tests with seven and four skips.
The earlier 3R hour supplies the timed measurements. No infrastructure
changes, normal-mode access or provider calls. Values automation remained
disabled.
