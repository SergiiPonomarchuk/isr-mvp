# Stage 3B.2 | External Bilim sandbox proposal

**Decision requested later.** Keep both existing previews local. No Firebase project, identity,
permissions, rules, indexes, services, spending or invitations are approved by this document.
The [3A gates](D2-external-testing-readiness.md) and [3B.1 contracts](D2-offline-account-access.md)
still apply. The [roster and cost rehearsal](D2-population-comparison.md) is offline.

## Smallest proposed trial

Invite the owner and up to five testers for four supervised windows in one month.
First test with just the owner and a second person. Preserve the existing UI and logic.
Use a dedicated sandbox project and one service for both the top-level site and API.
No custom domain, external map, model service, scheduled jobs, Firebase Hosting proxy
or normal-mode project dependency. Keep the local visitor preview as a separate fallback
for local use only. Never redirect external requests to it.

| Setting | Proposed value for approval |
| --- | --- |
| Project | New Firebase project `isr-bilim-trial-01`, subject to availability. Google Cloud billing required for Cloud Run. No existing project or shared database. |
| Location | Iowa `us-central1` for the pricing example and proposed runtime, Firestore and container repository. Confirm US data location before creation. |
| Database | Firestore Native Standard, only `(default)`. Deny every direct client read and write, including signed-in clients. |
| Service | Cloud Run `isr-bilim`, request billing, 1 vCPU, 2 GiB, min 0, service max 1, concurrency 16, timeout 180 s. Serialize heavy scoring per instance and reject excess work with a retry hint. No always-on watcher. |
| Image | Same-region private Artifact Registry, pinned digest. Build locally from the reviewed server allowlist and locked dependencies. Keep current and rollback images. No credentials in image or source. |
| Application origin | `https://isr-bilim-PROJECT_NUMBER.us-central1.run.app`, no port, tag or wildcard. Check the assigned [deterministic URL](https://cloud.google.com/run/docs/triggering/https-request) before activation. Reject all alternate hosts. |
| Auth | Firebase Authentication, Google only. Auth domain `isr-bilim-trial-01.firebaseapp.com`. Google callback `https://isr-bilim-trial-01.firebaseapp.com/__/auth/handler`. Use only the approved application and Auth helper hosts, remove unused local and preview origins. |
| Identity | Dedicated runtime account `bilim-runtime@isr-bilim-trial-01.iam.gserviceaccount.com`. No service-account key files, cross-project grants or normal credentials. |
| Access | Private service until the owner separately approves HTTPS entry. When open, only the sign-in shell and strictly necessary assets are public. Authenticate before directory access or any command. |

The project ID is a proposal. Its project number, OAuth client, web app registration
and URL are unknown until provisioning. Record and approve the actual tuple together.
Abort on missing or conflicting values, emulator flags, demo issuer, wrong database,
local grant handler or normal project references. A new external adapter must assert
the complete tuple at startup and on the first client construction. Preserve the
existing demo-only guards. No wildcard project override.

## Authentication and roles

1. Load the [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin) flow
   only in the top window, with memory-only persistence. Deliver a dedicated sign-in
   page with a tested CSP and popup policy. Keep the working frame opaque, sandboxed
   and unable to connect externally. Check the sending window, expected origin,
   message schema, command and sequence. Never send credentials through the frame.
2. POST the fresh ID token to `/session/login` over HTTPS. Check host, exact Origin,
   one-use CSRF challenge and recent sign-in. Use the Admin SDK to
   [verify signature, issuer, audience, expiry and revocation](https://firebase.google.com/docs/auth/admin/verify-id-tokens).
   Require this project's UID, Google provider, nonempty name and enabled invite.
   Unknown accounts get no roster, adoption, invitation lookup or auto-grant.
3. Exchange for a [15-minute Firebase session cookie](https://firebase.google.com/docs/auth/admin/manage-cookies)
   via the Admin SDK. Use a host-only `__Host-bilim` cookie, Secure, HttpOnly,
   SameSite=Strict, Path=/, with no Domain. Bind the verified UID and a private
   session digest to an expiry, account epoch and server-created view. Clear client
   token state. Require exact Origin, POST, JSON, CSRF and the view on mutations.
   No raw token, email, cookie, body, name or exported content in logs.
4. Verify the session with revocation checking and current policy on every request.
   Persist the view and outstanding confirmations across restarts. Rotate on fresh
   authentication. Never renew the existing 30-minute adoption after session expiry.
   Recheck active leases, membership and current role inside privileged write
   transactions, and before returning sensitive results or refreshing a watch.
5. Use private `sandboxAccess/{uid}` records with enabled, invited, owner, reviewer
   and epoch. Preapprove the UID through a controlled onboarding step without revealing
   profiles. The project operator verifies the intended owner independently, writes
   that UID's grant with the service closed and tests a second unprivileged account.
   Never infer privilege from first login, display name, profile number or email.
   Assign reviewer separately. Maintain the [35-command matrix](D2-offline-account-access.md#command-matrix).
6. On logout invalidate the session, clear the cookie and pending confirmations,
   disconnect watches and release only the matching lease. On removal, disable access
   or clear the role, increment epoch and invalidate active sessions. An authorized
   operator [revokes refresh tokens](https://firebase.google.com/docs/auth/admin/manage-sessions)
   for account removal. Confirm denial from two old tabs and after restart.
   Retain prior receipts and vote outcomes. Never transfer a role with a profile.

Use an operator-controlled process outside the visitor API for grants and revocation.
Propose a project-local custom runtime role with `datastore.databases.get` and
`datastore.entities.{get,list,create,update,delete}` for the sandbox database,
plus `firebaseauth.users.get` and `firebaseauth.users.createSession` for Auth.
Verify the [Firestore permission mapping](https://cloud.google.com/firestore/native/docs/security/iam)
and [Auth permissions](https://cloud.google.com/iam/docs/roles-permissions/firebaseauth)
in a private canary. No project Editor, IAM management, Auth account listing endpoint,
rules administration or deploy grants for the runtime. Admin database permissions
are broad within the database. Client rules cannot enforce the server's own
collection restrictions. Require a reviewed server path allowlist with no generic
write method, no grant writes, no seed edits and no arbitrary document reads.
Keep seed, deployment and emergency operator credentials separate.

## Proposed Firestore changes, external project only

* Use the deny-all policy in [the sandbox rules](../../firestore.sandbox-emulator.rules)
  for the dedicated database. Prepare a separate deployment directory with explicit
  target validation. Never reuse the root Firebase deployment configuration.
* Before seeding, propose [single-field exemptions](https://firebase.google.com/docs/firestore/query-data/index-overview)
  for all fields (`*`) in `user_vectors` and `issue_vectors`. These are accessed
  by ID. For `users`, exempt `*` and explicitly enable ascending `sandboxEligible`.
  Keep ID ordering. Exempt `weights`, `ballots`, `support`, `options`, `result`
  on `sandboxRounds`, the large score maps `isr_scores` and `relevance_scores` on
  `issues` and `discussions`, and `mr1_model` on `issues`. Leave membership, topic,
  phase, expiry, task, timestamp and audit query fields indexed. No speculative
  composite indexes. Validate real query plans and index storage before opening.
* Keep the sanitized 24,953-document baseline intact. Add 76 empty voting rounds.
  Load 15,000 then 10,029 creates on separate Pacific days with traffic closed.
  Reserve room for receipts, metadata and verification. Use create preconditions,
  resumable journals, typed read-back and a fresh reconciliation. Never import
  local accounts, leases, grants or visitor edits. No automatic migration.
* The cache is a candidate. Protect the synthetic base as immutable, publish an
  operator-controlled generation manifest last and bind each draft to its digest,
  scoring day, project, database and scoring version. Read the pointer in the
  publication transaction. Fail closed on mismatch. Keep live leases, titles,
  Values, review history, overlays and results outside it. Exercise invalidation
  across instances and cold starts before enabling reuse.

## Cost model in USD

These are planning estimates for a dedicated trial, before tax. Recheck rates
and the billing account's remaining allowances when approval is requested.
No costs from a running external service were observed.

| Resource | Monthly or daily assumption | Estimate |
| --- | --- | ---: |
| [Firestore Standard, Iowa](https://cloud.google.com/firestore/pricing) | One eligible database. Stay below 50,000 reads, 20,000 writes, 20,000 deletes per Pacific day, 1 GiB storage and 10 GiB outbound/month. Include seed, metadata and indexes. | $0 if within all allowances |
| [Firebase Google Auth](https://firebase.google.com/pricing) | Six invited accounts, no SMS or enterprise federation | $0 |
| [Cloud Run](https://cloud.google.com/run/pricing) | Allow 30 active instance-hours including startup and watches, 108,000 vCPU-s, 216,000 GiB-s and 100,000 requests. Request billing allowances are 180,000 vCPU-s, 360,000 GiB-s and 2 million requests. | $0 with available allowance, $3.17 at full list rates |
| [Artifact Registry](https://cloud.google.com/artifact-registry/pricing) | Up to 1 GiB-month stored, 0.5 GiB-month available at no charge | about $0.05, or $0.10 without the allowance |
| [Internet transfer](https://cloud.google.com/vpc/network-pricing) | Budget 2 GiB to Europe at $0.12/GiB before any transfer credit. One local bundle is about 6.9 MB, an unfiltered directory about 0.90 MB. | up to $0.24 for that volume |

Plan around **$0.29 for that month** if allowances are available, or **$3.51**
with Cloud Run and image storage fully billed and Firestore still within allowance.
This excludes excess traffic, additional operational tools, chargeable logs, managed
backups, point-in-time recovery and taxes. Cost the chosen backup and retention method
before activation. A service held active by watches all month for 720 hours would
cost about $69.95 for compute after the stated free allocation. Stop polling when
hidden, stop idle sessions and close access outside supervised windows.

A one-day unoptimized run at 70,594 reads exceeds 50,000 by 20,594. At the
Iowa read rate of $0.03 per 100,000 the incremental read cost alone would be
about $0.0062 if billed. The important issue on a hard quota is loss of service.
The measured workload and its exclusions are in the [comparison](D2-population-comparison.md).

## Operational limits and remaining decisions

* Propose a transactional, project-wide reservation counter with ceilings of 40,000
  reads, 16,000 writes and 16,000 deletes per Pacific day. Count retries and
  the counter's own operations. Reserve worst-case work before accepting it.
  Include directory reloads, cold starts, role checks, sessions, dashboard and
  watch traffic. Refuse excess work before mutation and explain when to try again.
  Preserve room for logout, recovery and moderation. Reconcile to monitored usage.
* For the first trial, use supervised Bilim issues. Do not change Join eligibility,
  scores or cutoffs. Avoid scheduling another large-public exercise on a day
  with insufficient headroom. Treat the Andim case as a separate capacity test.
* Add budget notifications at $1, $3 and $5 and an operator shutdown procedure.
  [Budgets do not enforce a spending cap](https://cloud.google.com/billing/docs/how-to/budgets).
  [Instance limits can briefly be exceeded](https://cloud.google.com/run/docs/configuring/max-instances).
  Public ingress can incur charges before application checks. A strict zero-cost
  requirement means staying local. No billing link or spend is authorized here.
* Before any invitations, choose location, hosting and exposure, consent, retention,
  removal and backup policy. Decide one participating profile per real account per
  round and a separate reviewer from the performer. Rehearse two-account role removal,
  simultaneous adoption, stale tabs, checkpoint recovery and UI rollback without
  restoring over later edits. Close the invitation gate and public ingress on failure.
  Keep normal mode and Values automation entirely separate.

## Status log

2026-12-28. PR181 merged. Stage 3B.2 produced an offline comparison and this proposal.
No project or configuration was created in the cloud. The next step is a bounded
offline integration and load rehearsal before any operator approval to activate.
