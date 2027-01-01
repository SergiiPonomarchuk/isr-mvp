# Stage 3AC | Option A implementation plan for Bilim

## Decision and scope

On 2027-01-01 the owner selected [Option A](D2-sandbox-hosting-comparison.md)
for offline planning. **Use direct Identity-Aware Proxy (IAP) on a
dedicated Cloud Run service as the design target. Keep access closed.**
An internet user could reach Google's login gate. Only individually
approved accounts could proceed to the application. This design would
not satisfy a future requirement for a network-invisible endpoint.

This planning packet leaves implementation, public ingress, billing,
resource creation, deployment, credential collection, real login, data
load and invitations on hold. Keep the original interface, Bilim map, sandbox-only
history and existing business rules. No connection to the normal project,
model calls, scheduled Values work or changes to either local preview.
The companion [configuration and operations review](D2-sandbox-option-a-controls.md)
contains the proposed IAM and index changes, cost envelope and recovery gates.

## What the two visitors would experience

1. After private notice and consent, the owner and one adult guest each
   receive an individual invitation through the approved operator. They
   open the same verified HTTPS address. Neither needs a VPN or a client
   installation. Unknown visitors stop at IAP.
2. The application shows the approved notice and a Google sign-in button.
   Google may ask for an account again. The first visit can require an
   operator to confirm the two account identifiers belong to the same
   invited person. Until confirmed, show a neutral access-pending screen
   with a private contact route and no directory.
3. After confirmation and a fresh login, show the existing adoption
   screen. The owner takes #4186 and the guest takes #3976 for the guided
   test of round #53. Both are fictional profiles. Changing profiles
   cannot give an account another vote. No reviewer role comes with
   ownership. Leave Contribution review pending without an eligible
   independent reviewer.
4. Signing out ends application access across tabs. Google may still
   remember the browser. Re-entry must satisfy the app's login policy.
   Explicit withdrawal disables the grant and releases only a matching
   lease. A later return starts without a profile or former privileges.

## Architecture and trust boundaries

```text
Browser on the approved run.app origin
  -> Google IAP checks the named account before invocation
  -> Cloud Run IAM accepts the dedicated IAP service agent
  -> hosted HTTPS handler checks the signed IAP assertion
       -> consent shell + Google-only Firebase Auth in the top window
       -> paired invitation + short application session
       -> original picker and opaque work frame
       -> authenticated /reader dispatch and shared budget
       -> sandbox-only Firestore in the new project

Separate operator path -> invitation, closure, import and recovery tools
```

IAP establishes who reached the service. Firebase Auth establishes the
application account. The private invitation determines which operations
that pair may perform. The adoption determines which fictional profile
may act. Keep all four decisions separate.

### Resolve the first-login dependency

A Firebase UID might not exist when the operator adds an IAP user. Do
not require a pre-existing UID to see the consent shell or grant access
to the first account that signs in.

- Record consent privately before enrolling anyone at IAP. Maintain an
  expiring, operator-created enrollment reference. On the first verified
  exchange associate the candidate IAP issuer and subject and Firebase
  project and UID with that reference in restricted storage. Allow only
  one pending pair per reference. Unknown or expired references cannot
  create an invitation. No directory, view, role or lease is issued.
- The access administrator confirms both identities through the agreed
  private channel, checks neither is bound to another invitation and
  atomically enables one pair with a new generation. Require a fresh
  verified exchange after approval. No email matching, browser-provided
  role, automatic owner grant or silent relinking. Require separate
  operator confirmation for the initial owner. Expire unused pending
  records and reconcile any Auth-only accounts created during sign-in.
- Keep pairing and operational identities out of public data. Capture
  the verified display name and stable account reference privately for
  moderation. Expose only the synthetic identity in participation views.
  Only send the capability flags needed for the current interface.
  Keep private attribution and account identifiers out of ordinary
  views, public exports and logs. Restrict identity lookup to the owner.

### Request contract to implement and test

| Surface | Checks and resulting state |
| --- | --- |
| Every request | Check deployment identity and exact origin policy. Verify the signed IAP assertion with a trusted library, issuer, service audience, signature and validity interval. Reject missing or ambiguous identity. Only trust the configured platform boundary. Never use an unsigned email header as proof. |
| Initial GET / | After IAP, serve the minimal consent shell if the app login is absent. Serve the original picker only for a valid, enabled pair. Protect assets and frame requests before reading private bytes. No shared response caching. |
| POST /session/challenge | Exact Origin, JSON, bounded body, consent and admission limit. Bind a one-use challenge to IAP subject, origin, browser context and expected invitation state. Start with the 60-second lifetime and six starts per minute of [3T](D2-sandbox-access-rehearsal.md). Test actual login latency before fixing these limits. |
| POST /session/login | Consume the challenge once across workers. Use the Firebase Admin verifier with revocation and disabled-account checks, exact project and issuer, Google provider and verified account attributes. Require recent authentication within five minutes and strictly after the applicable grant boundary. Convert seconds to milliseconds explicitly. Deny ambiguous times. Recheck the pair, consent and generation during issuance. Initial unpaired exchanges follow the pending flow above. |
| Session and GET /frame | Propose an opaque server session with the [3Z per-login cookie](D2-sandbox-late-responses.md), Secure, HttpOnly, Strict, root path and no Domain. Store only a digest of the secret. Expire after 15 minutes or earlier if required by the underlying assertion. Recheck the current IAP subject, grant and account status. Deliver the authorized self-contained opaque frame with restricted CSP, no direct network access and validated parent messages. |
| POST /session/context and /reader | Restore CSRF state only to the authenticated same-origin top window. Enforce exact JSON fields, CSRF, view and command allowlists as applicable. Reject local enter. Resolve the actor on the server. Check membership, role, lease, revision, invitation and closure state in the transaction and again before disclosing private results. |
| Expiry, offline and exit | Distinguish a login redirect or non-JSON response from a successful command. Pause, never replay a write, and reconcile uncertain delivery by operation ID. Keep a draft only in the still-authorized frame. Scope resets and cookie deletion to the originating session. Invalidate views, watches and pending confirmations across workers on exit even when profile release fails. |

In production design reviews require proof of the browser binding used
in place of the mock connection identifier. A proposed pre-login cookie
is short-lived, random, host-only and HttpOnly, bound to a single challenge
and never reused as the app credential. Confirm the popup completes on
the original top origin. Keep raw identity tokens transient. Account
revocation after exchange must be checked through trusted server state,
including disabled status and revocation time against the original sign-in.
Unknown verifier or policy status denies private work. Do not let an IAP
refresh or a refreshed ID token advance the invitation generation.

## Offline implementation sequence

Each row is a proposed, independently reviewable change. Preserve the
local demo and regression tests throughout. A passing synthetic test
cannot authorize the corresponding cloud action.

| Order | Deliverable | Acceptance before moving on |
| --- | --- | --- |
| 3AD | Target and identity contract with injected fake verifiers, synthetic enrollment and a clock. No SDK clients, network listeners or deployable artifact. | Invalid configuration stops before client creation. Cover first pairing, double use, wrong pair, role denial, changed invitation, revoked account, unknown verifier status and simultaneous exchanges. No session on failure. |
| 3AE | Separate hosted entry design and authenticated request adapter against offline doubles. Reuse the original UI asset sources. | Two workers and two tabs. Verify all 25 existing assets plus the new shell boundary, challenge, login, context, identify and exit. Repeat the 35 commands × four roles matrix with 126 admitted and 14 denied at entry. Exercise domain-specific denials separately. |
| 3AF | Extract target-independent sandbox handlers, bind storage and test shared session, admission and quota records on a disposable emulator. | No new accepted project in any existing local or normal entry point. Prove byte and behavior parity where applicable, no provider dispatch, membership and ISR parity, single adoption, transaction denial on revocation and no stale disclosure. |
| 3AG | Assemble a review-only package, test two distinct compatible revisions, load and restore the full synthetic generation, repeat browser and capacity rehearsals. | Verify the [operations gates](D2-sandbox-option-a-controls.md#acceptance-and-recovery) including one full measured hour. Record the evidence, residual risks, reviewed IAM and index proposal and revised costs. Stop before any infrastructure action. |

### Code boundaries

- Keep [candidate.js](../../scripts/stage3/candidate.js) and
  [build.js](../../scripts/stage3/build.js) loopback-only. Design a
  separate, closed-by-default composition root and manifest. Exclude test
  logins, mock verifiers, operator tools, local files and provider SDKs
  unrelated to access. Do not ship a switch that disables checks.
- [account.js](../../scripts/stage2/account.js) assumes the demo issuer.
  [service.js](../../scripts/stage2/service.js) serves local assets before
  account resolution and creates a demo-shaped actor. Extract pure policy
  and command handling behind separate trusted adapters. Do not fabricate
  demo claims for a real login. Remove emulator bindings from the hosted
  asset graph including [sandbox-mode.js](../../prototype/sandbox/sandbox-mode.js),
  [session.js](../../scripts/stage2/session.js) and [frame.js](../../scripts/stage2/frame.js).
- [Join](../../functions/join-issue.js), [MR1](../../functions/mr1-engine.js),
  [projection](../../scripts/stage3/projection.js), [Contribution](../../functions/sandbox/contribution.js)
  and [moderation](../../scripts/stage2/moderation.js) have explicit
  project checks. Keep existing entry guards intact. Share scoring and
  lifecycle logic below them using a verified sandbox-only storage adapter.
  Pin the offline embedding space. Missing inputs close the affected
  operation. Never fall through to normal matching or a provider.
- Port the [shared transaction checks](../../scripts/stage3/cohort-runtime.js)
  and [session coordinator](../../scripts/stage3/coordination.js) with a
  separate target-bound factory. Reject any client-supplied project, path,
  actor, grant, budget or clock. Keep operator-only methods off /reader.

## Approval boundary

Approve 3AD separately to begin offline implementation. Later approvals
remain separate for infrastructure and billing, real authentication,
private deployment, data load, two-person testing and wider windows.
Reconcile this packet with the [3S checklist](D2-sandbox-activation-review.md#activation-checklist-in-order)
before any external action. No owner action is required to keep everything closed.

## Status log

2027-01-01. PR210 merged at 735c01f. Option A selected for planning.
Rebuilt the existing loopback trial in temporary storage and checked
all 25 assets and 56 server files. Its manifest matched [3AA](D2-sandbox-external-readiness.md).
Confirmed the five visitor, 23 participant, five owner and two reviewer
commands. The Windows regression suites passed 564 Node and 443 Python
tests with seven and four skips respectively. No hosted code, operator
accounts or infrastructure were created. The new acceptance tests are
planned work. Normal mode remained isolated and Values automation disabled.

2027-01-01. PR211 merged at f2cd797. The owner authorized
[Stage 3AD](D2-sandbox-identity-contract.md) offline. Later stages
and all infrastructure changes remain separate decisions.

2027-01-01. PR212 merged at 8b39b47. The owner authorized
[3AE](D2-sandbox-authenticated-entry.md) offline. Shared storage and
all infrastructure changes remain separate decisions.

2027-01-01. PR213 merged at 8a211f1. The owner authorized
[3AF](D2-sandbox-shared-entry.md) on a disposable emulator. Packaging,
full-hour acceptance and activation remain separate decisions.

2027-01-01. Merged PR214 at d348129. The owner authorized
[3AG](D2-sandbox-revision-hour.md) offline. Infrastructure stays on hold.
