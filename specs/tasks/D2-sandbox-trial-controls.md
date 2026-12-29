# Candidate changes for a dedicated Bilim trial

[Stage 3D decision](D2-sandbox-decision.md) · **Review only.** The baseline is
a nonexistent external environment. Every row is a proposed addition. No existing
resource, root Firebase configuration, rule file, project alias, preview, grant or
scheduled task changes. The examples below are inert Markdown. No deployment
directory, live login endpoint or external package is included.

## Configuration delta

| Add | Exact proposal |
| --- | --- |
| Target | One new project `isr-bilim-trial-01`, subject to availability. Firebase Auth and Firestore Native Standard `(default)` only for this sandbox. Proposed database and runtime region `us-central1`. No connection to the existing projects. |
| Runtime | Cloud Run `isr-bilim`, one container, request billing, 1 vCPU, 2 GiB RAM, min 0, service max 1, concurrency 16, timeout 180 s. One expensive scoring command per instance. No background workers. Initially internal ingress, IAM authentication required, no public invoker. |
| Image | Same-region private Artifact Registry repository `bilim`, image `app`, pin SHA-256 digest. Retain current and fallback digests. Build from a clean allowlist with locked dependencies. No source tree, local grant file, emulator client, test identity or service keys in the image. |
| Origin | Only `https://isr-bilim-PROJECT_NUMBER.us-central1.run.app` after comparing with the actual assigned URL. Reject substituted hosts, custom ports and traffic tags. Keep [the integrated assets](../../scripts/stage3/build.js) behind the session except for the minimum sign-in shell. No external map. |
| Auth | Google only. Proposed Auth domain `isr-bilim-trial-01.firebaseapp.com`. Callback `https://isr-bilim-trial-01.firebaseapp.com/__/auth/handler`. Limit authorized hosts to the approved service and helper. Exact token audience is the project ID and issuer is `https://securetoken.google.com/isr-bilim-trial-01`. |
| Public access | None. A later, separately authorized private two-person test must establish the HTTPS access path. If it requires public network ingress or unauthenticated platform invocation, present that delta for approval first. A sign-in page already entails public traffic and cost exposure. |
| Gate defaults | Invitations disabled, no accounts enabled, no owner by default, writes closed, generation unpublished, quota ledger unavailable. Any missing or conflicting binding denies startup or access. No mail, models, real maps, normal database or Values automation. |

Project number, real origin, registration ID, OAuth client, service principal,
artifacts, budget account and generation digest must be verified as one approved
set. Unknown values are blockers. A substitute project, region, host or service
requires a revised packet. No placeholder fallback. Reject emulator flags, demo
credentials, unexpected database and legacy endpoints **before constructing clients**.
Do not loosen any existing loopback guard.

### Permissions to review

The proposed runtime principal is `bilim-runtime` in the new project only.
Give it a candidate custom role with the following permission set, without
project Editor, deployment, billing, rule, grant-administration or backup rights.

```json
{
  "includedPermissions": [
    "datastore.databases.get",
    "datastore.entities.get",
    "datastore.entities.list",
    "datastore.entities.create",
    "datastore.entities.update",
    "datastore.entities.delete",
    "firebaseauth.users.get",
    "firebaseauth.users.createSession"
  ]
}
```

Validate [Firestore transaction permissions](https://docs.cloud.google.com/firestore/native/docs/security/iam)
and [Auth permissions](https://docs.cloud.google.com/iam/docs/roles-permissions/firebaseauth)
before approval. Database metadata lookup belongs to operator preflight.
Database-wide entity rights cannot enforce private collection boundaries.
The server must constrain paths and fields, disallow arbitrary reads and writes,
and prohibit grant writes and seed edits. Audit privileged operations. Separate
deployment and image publication, temporary create-only seed loading, access
administration and recovery into operator duties. Do not share runtime credentials.
Remove temporary privileges at closure.

### Firestore proposal

For a **new, empty** project, the proposed isolated configuration references
only two files within its own reviewed directory. Never point this proposal at
the root Firebase configuration. Stop and reconcile if existing configuration,
indexes or data are found. Nothing should be deleted to match this example.

```json
{
  "firestore": {
    "database": "(default)",
    "rules": "bilim.rules",
    "indexes": "bilim.indexes.json"
  }
}
```

Proposed `bilim.rules` mirrors the [sandbox deny policy](../../firestore.sandbox-emulator.rules).

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{path=**} {
      allow read, write: if false;
    }
  }
}
```

Proposed `bilim.indexes.json` uses the [single-field format](https://firebase.google.com/docs/firestore/query-data/configure-indexes-json).

```json
{
  "indexes": [],
  "fieldOverrides": [
    {"collectionGroup":"users","fieldPath":"*","indexes":[]},
    {"collectionGroup":"users","fieldPath":"sandboxEligible","indexes":[{"order":"ASCENDING","queryScope":"COLLECTION"}]},
    {"collectionGroup":"user_vectors","fieldPath":"*","indexes":[]},
    {"collectionGroup":"issue_vectors","fieldPath":"*","indexes":[]},
    {"collectionGroup":"sandboxRounds","fieldPath":"weights","indexes":[]},
    {"collectionGroup":"sandboxRounds","fieldPath":"ballots","indexes":[]},
    {"collectionGroup":"sandboxRounds","fieldPath":"support","indexes":[]},
    {"collectionGroup":"sandboxRounds","fieldPath":"options","indexes":[]},
    {"collectionGroup":"sandboxRounds","fieldPath":"result","indexes":[]},
    {"collectionGroup":"issues","fieldPath":"isr_scores","indexes":[]},
    {"collectionGroup":"issues","fieldPath":"relevance_scores","indexes":[]},
    {"collectionGroup":"discussions","fieldPath":"isr_scores","indexes":[]},
    {"collectionGroup":"discussions","fieldPath":"relevance_scores","indexes":[]},
    {"collectionGroup":"issues","fieldPath":"mr1_model","indexes":[]}
  ]
}
```

Keep automatic indexing for every other collection and field. The
[directory query](../../functions/sandbox/profile-filter.js) needs equality on
`sandboxEligible` and document ID ordering. Vector documents are fetched by
ID. The [round reader](../../scripts/stage2/read.js) requires `members` array
membership, and phase, expiry, membership, audit and task lookups remain indexed.
The large score maps and [MR1 model](../../scripts/stage2/mr1-matching.js)
are payloads. Before any invitation, compare the measured query inventory, query
plans, index bytes and membership/weight results in a separately approved
private target. Do not infer production index support from emulator success.

## Authentication and application boundary

1. Before login present the notice and require affirmative consent. Use the top
   window only, memory-only Google sign-in and HTTPS. The opaque work frame
   never receives credentials. Check frame source, message shape and sequence.
2. Propose `POST /session/login` with a one-use challenge and fresh ID token.
   Verify signature, audience, issuer, provider, recency, active UID, verified
   account name, expiry and revocation. Check the invitation record before
   granting any directory access. An unrecognized UID has no rights.
3. Issue a [15-minute session cookie](https://firebase.google.com/docs/auth/admin/manage-cookies)
   named `__Host-bilim` with Secure, HttpOnly, SameSite=Strict, Path=/ and
   no Domain. Clear token state. Require exact origin, JSON, CSRF validation
   and server-issued view for mutations. Disable local `enter`.
4. Bind private `sandboxAccess/{uid}` policy to enabled, invited, owner, reviewer
   and epoch. Resolve current policy for every request. Check the epoch, lease
   and role again inside the transaction, and before releasing private responses.
   Keep [the command matrix](D2-offline-account-access.md#command-matrix).
   Validate the 30-minute renewable adoption separately. Session expiry stops
   renewal. Reauthenticate before resuming a valid lease.
5. Logout invalidates the view and confirmations, disconnects watches and clears
   the cookie even when lease release fails. Release only the matching lease.
   Removal also increments the epoch, disables access and requires operator
   [token revocation](https://firebase.google.com/docs/auth/admin/manage-sessions).
   Verify denial in two stale tabs and after restart. There is no opportunity
   to adopt a different account's privileges.

The normal environment stays blank and independent. The sandbox uses the original
fictional geography and synthetic identities. A target, role, session or quota
failure must leave the service closed with no redirect to another database.

## Operator playbook, proposed only

**Default state is closed.** Keep an evidence record for each gate with the
operator, UTC time, target, commit and image digests, observed counts, result
and approval reference. Do not include names, secrets, raw requests or exports.

| Gate, in order | Required evidence before the owner can open the next gate |
| --- | --- |
| Offline acceptance | All [offline checks](D2-sandbox-decision.md#offline-work-recommended-next) pass. Owner chooses region, cost exposure, privacy terms, operator coverage and trial rules. |
| Project and billing | Separate approval for creation. Record actual identifiers and allowances. Reconcile the candidate configuration and reviewed IAM diff. Stop if any component already points to another environment. |
| Authentication and deployment | Separate approval for each. Private deployment first. Verify the clean package, locked dependencies, expected service identity, isolated storage and denied direct client access. Prove rollback to the reviewed prior image before an external login. |
| Data load | Separate approval. Use a sanitized, pinned source only. Reconcile each create and all read-backs under the day plan. No visitor edits, grants or local leases. Check indexes, sizes, query plans, permissions and accounting. |
| Two-account rehearsal | Separate authorization for the exact access path. Verify owner identity independently and an ordinary second account by UID. Confirm visitor denial of management and review, rename and session recovery, single adoption under contention, correct round ownership, review independence, revocation mid-request, session expiration, redaction and outage closure. Remove the second grant and test old tabs. |
| Invitations | Record explicit approval of the named window and audience. The operator sends the notice privately, confirms consent and identity, and enables only approved UIDs. Never send credentials or a shared login. Test unknown-account refusal. No participation without supervision. |

### Participant notice for review

> Bilim is a shared fictional city. You adopt a synthetic person temporarily.
> Other participants and future holders can see what you contribute or edit,
> including the profile and its Values. Use invented details. Do not enter
> personal or sensitive information. Other participants see the synthetic
> identity. Restricted operators can link each change to your sign-in account
> and the account name at the time. We use that link for moderation, corrections
> and evaluating this test. A profile can be held for 30 minutes and renewed
> while active. Changing profiles cannot give you another vote in the same round.
> You can leave or ask the operator to remove content. A closed vote may retain
> its anonymous outcome. Hidden material can remain in restricted records and
> backups for the periods below.

Supply the named operator, contact route, exact dates, region, Google processing,
retention periods and removal limits alongside this notice **before** consent.
Record only the private account reference, notice version, time and decision
needed for proof. Declining or withdrawing closes access. Review any research
reuse separately. The following periods are proposals, subject to institutional
and privacy review.

| Data | Proposed handling |
| --- | --- |
| Public views | Synthetic identity only. Restrict detail by membership. Never disclose an account label through the directory, browser data, normal logs or an export. |
| Session and adoption | Terminate on logout or withdrawal. Invalidate private sessions immediately and purge expired session state within a day. Preserve the round lock independently through closure. |
| Shared edits, discussions and tasks | Limit to the one-month trial. On request suspend access and hide reported text promptly. Acknowledge within two working days. Review prior and later edits, replies and dependencies before removal. |
| Attribution, before-images, ballots and audit | Owner-only identity lookup by stable UID and historical name. Preserve a review trail during the trial. Resolve requests and purge identifiable trial records and test Auth accounts within 30 days after closure, including exports and derived copies. Keep only approved nonidentifying aggregates. Never reopen a frozen vote to erase a name. |
| Backups and service logs | Propose daily database backups with seven-day retention. Delete or expire remaining copies after the final purge, within seven more days. Reapply removals before any restore is accessible. No request bodies or identifiers in application logs. Inventory provider metadata and [mandatory log retention](https://cloud.google.com/logging/quotas) separately before making deletion promises. |

On a removal request, verify the requester privately and freeze the matching
account. Search by UID, including prior labels. Preview each change and compare
the current revision before committing. If it would erase another holder's edit,
detach or redact only the attributable content and escalate unresolved dependencies.
Cover replies, marks, profile overlays, proposals, tasks, evidence, snapshots,
receipts and downloaded copies. Preserve the immutable synthetic baseline. Check
both owner lookup and a participant view after removal. Record counts and exceptions
without copying the content. Hiding alone cannot close a deletion request.

### Window, incident and recovery drills

* **Open.** Confirm the exact approved origin, private and public routes, day
  ledger, recovery allowance, generation, previous image and operator contact.
  If the backup, meter, reviewer or authorization checks are unavailable, defer
  affected operations. Require a valid independent reviewer for an approval.
* **Close.** Stop admission, drain bounded work, invalidate sessions, end watches
  and disable ingress. Reconcile commits with receipts and measured usage.
  Keep recovery access private. Record any unfinished operation before reopening.
* **Incident.** For identity exposure, cross-project signals, duplicate votes,
  missing receipts, corruption or budget anomalies, immediately close admission
  and ingress. Disable affected grants, revoke sessions, contain the affected
  revision and preserve minimal restricted evidence. The operator scopes the
  impact, notifies the owner, arranges required notices and records the fix.
  No other environment receives traffic. Require owner sign-off before reopening.
* **Application rollback.** Keep access closed. Verify the previous image against
  the same schema, private policy and generation. Route only to the approved
  compatible digest. Keep new MR1 publication disabled on a degraded fallback.
  Recheck one lease, a post-checkpoint edit, one replayed operation and a frozen
  result. If incompatible, stay closed. Never overwrite the database to roll
  back a UI change.
* **Database recovery.** Rehearse [restoration](https://docs.cloud.google.com/firestore/native/docs/backups)
  into a **new isolated recovery database** with no visitor or runtime grant.
  Verify the 24,953 immutable seed documents, reconcile 76 round origins and
  all later receipts, invalidate restored sessions and suppress withdrawn data.
  Compare a deliberate later edit, replay one operation exactly once, and verify
  the frozen winner and weights. An older backup alone cannot reconstruct later
  writes. If a trusted later record is missing, report the loss window and
  remain closed. Recovery does not automatically repoint the service. Require
  separate approval of a reconciled target and a fresh two-account test.

The stop condition for this stage is delivery of the packet. No operator action,
onboarding or acceptance of ongoing charges follows from a merge.
