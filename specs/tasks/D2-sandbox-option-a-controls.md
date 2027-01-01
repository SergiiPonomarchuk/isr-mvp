# Stage 3AC | Option A configuration and operations review

Companion to the [implementation plan](D2-sandbox-option-a-plan.md).
**Inert proposal only.** All identifiers below are candidates or
placeholders. There is no authorized external target. The baseline for
comparison is the [3D proposal](D2-sandbox-trial-controls.md), not any
existing Firebase configuration. Never apply this to the normal project.

## Configuration and callback inventory

| Setting | Proposed value or change | Required evidence before use |
| --- | --- | --- |
| Environment | Dedicated new project `isr-bilim-trial-01`, region `us-central1`, Native Standard database `(default)`, service `isr-bilim`. | Availability, project ID and number, billing, location, empty database and dedicated service identities verified independently as one set. Reject mismatches before constructing clients. |
| Service | Request billing, 1 vCPU, 2 GiB, min 0, target max 1 instance, concurrency 16, timeout 180 s. One expensive calculation at a time. | Verify actual settings, startup, peak memory, watch duration, contention, shutdown and overlapping revisions. No assumption that max instances is a billing cap. |
| Ingress | Initial state closed. Later change internal-only to all network ingress for remote browsers **only with** direct IAP and IAM invocation enforcement already verified. | Explicit approval for this change. No unauthenticated invocation. Prove anonymous and unauthorized denial on all entry paths. No alternate LB, custom domain, tunnel or unreviewed traffic tag. |
| Service origin | Exact assigned HTTPS run.app URL, known only after approval and creation. | Pin the verified scheme and hostname, trusted proxy behavior, approved origin and callback registrations. Reject alternate hosts, ports and forwarded identities. No URL guessed from a project name. |
| IAP OAuth | External audience and custom OAuth client if outside the organization. IAP callback `https://iap.googleapis.com/v1/oauth/clientIds/CLIENT_ID:handleRedirect`. | Check organization restrictions, consent configuration, exact client and named test users. Scope IAP access to this service. No identity data in repository artifacts. |
| IAP assertion | Issuer `https://cloud.google.com/iap`, audience `/projects/PROJECT_NUMBER/locations/us-central1/services/isr-bilim`. | Verify with the direct Cloud Run audience, trusted keys and time bounds. Never accept the load-balancer audience, OAuth client ID or URL as a substitute. |
| Firebase Auth | Google-only provider in the same dedicated project. Candidate helper `isr-bilim-trial-01.firebaseapp.com`. Callback `https://isr-bilim-trial-01.firebaseapp.com/__/auth/handler`. | Verify exact registration and authorized domains. ID-token audience is the project ID and issuer is `https://securetoken.google.com/isr-bilim-trial-01`. Check revocation, disabled users, provider, UID and name. Test the two distinct redirects on real devices before guests. |
| Build | Private same-region repository `bilim`, image `app`, immutable image digest. | Record source revision, lock, dependency inventory, image provenance and two tested compatible image digests. Exclude mock identities, deployment tools, local keys, normal configuration, raw data, AI clients and external maps. |

Design references from the [3AB comparison](D2-sandbox-hosting-comparison.md)
include [direct IAP](https://cloud.google.com/run/docs/securing/identity-aware-proxy-cloud-run),
[external OAuth](https://cloud.google.com/iap/docs/custom-oauth-configuration),
[signed assertions](https://cloud.google.com/iap/docs/signed-headers-howto)
and [Firebase verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens).
Revalidate against the selected project before real use. No hosted
configuration or provider entitlement was inspected in 3AC.

## Proposed permission changes

| Principal | Candidate access | Excluded |
| --- | --- | --- |
| Named owner and guest | IAP `roles/iap.httpsResourceAccessor` on this service after consent and approval. App rights come from the separate grant. | Direct Cloud Run invocation, database or project roles. No broad group or domain grant. |
| IAP service agent | `roles/run.invoker` on the dedicated service only. | Application data access. No `allUsers` or `allAuthenticatedUsers` bindings. Review inherited grants. |
| Attached runtime identity `bilim-runtime` | Candidate seven permissions below. Dedicated identity, no static key. | IAM, deploy, backup, user administration, grant management and general project roles. |
| Release and build operators | Separate image publisher and revision deployer, constrained to the reviewed repository, service and runtime identity. | Routine participant, seed, recovery and grant access. |
| Temporary seed loader | Approved target, create and read-back only, journaled, revoked after verification. | Overwrite, delete and grants. |
| Access operator | Pair, enable, revoke, review conflicting locks, record withdrawal and coordinate provider revocation through separately restricted tooling. | No browser command for grant administration. No automatic reviewer privilege. |
| Recovery and cleanup operators | Time-limited backup, restore, reconciliation and deletion duties with independent verification. | No automatic reopening, deployment or access to normal data. |

Retain these seven entries from the eight proposed in 3D for review.
They are a candidate set to test against SDK operations, not an applied role.

- `datastore.databases.get`
- `datastore.entities.get`
- `datastore.entities.list`
- `datastore.entities.create`
- `datastore.entities.update`
- `datastore.entities.delete`
- `firebaseauth.users.get`

Omit `firebaseauth.users.createSession` for the proposed opaque session.
The application verifies the login proof and issues its own handle. A
switch to Firebase-minted session cookies requires another permission and
session semantics review. Prove required access, expected denials and absence
of excess inherited access with the final SDK and image before invitation.

**Important limitation.** Entity mutation permissions reach across the
database. Neither the proposed role nor deny-all client rules alone can
prevent the runtime from changing grants or seed data. Use server-owned
paths, typed operations, immutable collection checks and a test that
rejects every grant or seed write through participant handlers. Keep
operator tools out of the runtime. Before activation document the residual
administrator risk and decide whether to require a separately protected
grant authority. No claim of collection-level IAM isolation.

## Data and index delta

Use the [14 proposed overrides](D2-sandbox-trial-controls.md#firestore-proposal)
as the reference. Keep direct client reads and writes denied. Preserve
the original 14 entries, including the explicit directory exception.
Propose four additional field overrides, for 18 total, subject to
private query-plan and cost verification.

| Collection group | Field | Proposed index entries |
| --- | --- | --- |
| sandboxRoster | body | None. Chunks are read as a bounded set and verified by ID and digest. |
| pending | until | Ascending COLLECTION_GROUP |
| topics | until | Ascending COLLECTION_GROUP |
| views | until | Ascending COLLECTION_GROUP |

Check for unrelated uses of these group names before replacing inherited
indexes. Retain required collection-scope indexes. Verify the automatic
collection query on `sandboxWorkerSessions.until` and the lease owner and
expiry queries. Keep membership arrays, phase, time, eligibility and
audit filters indexed. Exercise title plus phase, public member lookup,
round membership, moderation date range and all new expiry scans. Add
only evidenced composite requirements to a later reviewed diff. No
index or rule file is generated here.

Keep existing adoption, lease, policy, session-view and audit semantics.
Proposed new private records for offline design are as follows.

| Record | Ownership and lifecycle |
| --- | --- |
| Enrollment and pairing | Short-lived pending reference, verified subjects, consent version and outcome. Only the operator activates the resulting one-to-one pair. Keep identity mapping private and purge unused records. |
| Login challenge | Digest, binding, generation and deadline. Consume transactionally once across revisions. A later approval requires another challenge. |
| Session | Opaque handle digest, independent cookie suffix, account and IAP binding, policy generation, authentication time, deadline and revocation marker. Bind existing views and confirmations to this root. Never store bearer tokens. |
| Trial state and ledger | Shared closed/open state, verified generation, authorized time window, admission and watch reservations, daily consumption and recovery reserve. The same data must govern both revisions. |

Design point lookups and bounded expiry scans for each new record type.
Reconcile any additional indexes and operation charges before deployment.
The current [cleanup](../../scripts/stage3/session-limits.js) checks
four sources with up to 12 documents each and skips inactive root markers.
It does not cover the new records. Prove pagination even if the first
page contains unrelated paths. Keep replay-denial records through the last
possible reuse time. Provide separately budgeted cleanup during closure.

## Cost and admission policy

Use the [3AB rates and exclusions](D2-sandbox-hosting-comparison.md#monthly-model-in-usd)
without assuming credits. No new quote or spend approval. For the same
100,000 requests, storage, traffic, builds and logs, the higher planning
case is approximately $0.715 fixed plus $0.1044 per active instance-hour.

| Monthly active hours including watches and startup | With modeled allowances | Higher planning case |
| ---: | ---: | ---: |
| 16 | $0.40 | $2.39 |
| 30 | $0.40 | $3.85 |
| 60 | $1.44 | $6.98 |

Recommend modeling **16 active hours** as the initial planning envelope
for the later pilot. This leaves approximately $0.61 before the proposed
$3 suspension point in the higher case. It is not a hard cap. The 30-hour
case already exceeds that point. Keep the earlier $1 reconciliation,
$3 suspension and $5 closure thresholds as proposals. Verify actual
allowances and non-modeled charges before accepting any tolerance.
Limit access to supervised windows and drain watches at closure.

Keep the daily Pacific ledger at 40,000 reads, 16,000 writes and 16,000
deletes including 200 of each reserved for recovery. Missing, stale or
inconsistent state blocks admission. At 20,829 reads for the earlier
[3R hour](D2-sandbox-reliability.md), only 18,971 ordinary reads remain
before new authentication, cleanup and other traffic. Remeasure all
paths before estimating hosted headroom. Charge failed and uncertain
operations conservatively. Allow only one guided hour per Pacific day.
Keep large Andim work on a separate day.

Test one active watch per account, six total, up to 12 starts per minute
per account and 90 seconds per watch. The emulator currently allows three
tabs per account. Enforce the tighter pilot limits across revisions.
Hold ordinary in-flight work at 14 including watches, leaving two logical
slots for exit and recovery. Confirm actual capacity during cold start and
overlap. Do not promise that application limits reserve platform capacity.

## Acceptance and recovery

| Gate | Required proof and stop condition |
| --- | --- |
| Offline contract | Reject wrong or missing project, issuer, callback, origin, audience, pairing, grant epoch and generation. Prove zero client construction on invalid configuration. Deny replay, second use and alternate-account sign-in. |
| Offline application | Two workers, old and new tabs, all entry roles, 25 asset paths, CSP and no credential disclosure. Exercise authorization changes before commit and disclosure. Repeat pointer, keyboard, delayed replies and dropped sign-in checks. Recovery cannot auto-send a draft or evict another holder. |
| Offline operations | Repeat six simulated participants for one hour against all 9,150 profiles. Include admission, authentication, rejections, cleanup and recovery. Compare the journal with actual emulator counts. Stop on drift, unexpected dispatch or unbounded reads. |
| Provisioning and billing | Owner approves the final target, operator coverage, participant terms, costs and spend tolerance. Verify a new empty project, inherited permissions and no route to normal mode. No access opens here. |
| Auth and deployment | Separate approvals. Verify both callbacks, exact identities, IAP denial, closed app, immutable builds and rollback before admitting anyone. Only then consider a separately approved ingress change. Test direct paths, expired credentials, redirects and denial during an active request. |
| Load and recovery | Separate approval. Create only the pinned 24,953 documents, 92 roster chunks and 76 round overlays. Split 25,121 creates over at least two closed days. Journal and read back every record. Publish the generation last. Verify indexes, query plans, storage below 0.8 GiB and projected monthly Firestore egress below 8 GiB. |
| Two people and wider pilot | Separate approvals. Test owner and guest first, including #53, private attribution, denial of guest moderation and review, withdrawal and stale tabs. Only then consider up to five guests plus the owner across four supervised windows. |

**Stop and recover.** Close admission on identity, cost, meter, data or
generation mismatch. End watches, revoke app access, remove the affected
IAP grant and reconcile in-flight receipts. Use the previous compatible
image against the same ledger and data for application rollback. For
database recovery use a closed isolated copy, restore the pinned source,
apply the protected later journal and withdrawal register, invalidate
sessions and verify later edits, weights, frozen results and repeated
purge. Missing evidence or incompatible revisions keep the service closed.
Require a separate reopening decision.

Keep the [participant notice and removal plan](D2-sandbox-trial-controls.md#participant-notice-for-review)
under review. Name the incident lead, deputy, reviewer and private contact.
Reconcile logs, exports and backup retention before promising deletion.
Record only redacted evidence, timestamps, counts, target, digests and
approval references in project documentation.
