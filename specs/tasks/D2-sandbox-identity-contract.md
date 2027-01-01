# Stage 3AD | Offline target and identity contract

## Approved scope

Implement the 3AD row of the [Option A plan](D2-sandbox-option-a-plan.md)
after PR211. Apply the [configuration and pairing controls](D2-sandbox-option-a-controls.md)
to a single synthetic target in memory. Use a controlled clock and
injected verification doubles. Keep the original interface, local
candidate and all existing target guards unchanged. No SDK, listener,
deployable artifact, real credentials, infrastructure, normal data,
provider dispatch or scheduled Values work.

## Plan and acceptance

1. Validate a complete synthetic project, database, service, generation,
   origin, issuers, audiences and callbacks before constructing any
   verifier. Reject missing, changed or extra configuration. Zero factory
   calls on invalid input.
2. Separate private enrollment and approval from application calls. Admit
   only pre-consented synthetic subjects. On the first verified exchange
   return pending only. Require operator confirmation of the exact unique
   pair, explicit role and fresh sign-in after approval. No session,
   directory, profile, implicit reviewer or self-assigned role on failure.
3. Bind six starts per minute per subject and a one-use 60-second
   challenge to the trusted browser context, origin, consent and current
   invitation. Test concurrent claims and stale completions within one
   shared in-memory authority. Reject replay, mismatched pairs, expired
   credentials, stale or ambiguous times and unknown verification results.
4. Resolve short sessions against fresh IAP and account checks. Test
   grant changes, withdrawal, re-invitation, revocation, role denial,
   expiry and exit. Check authorization again after asynchronous work.
   Keep identity data private and persist no raw bearer material.

## Implemented boundary

[identity-contract.js](../../scripts/stage3/identity-contract.js) exposes
a private operator interface and an application interface to the test
harness. The sole accepted target is a frozen synthetic configuration.
The verifier factory receives that target after validation. There is no
environment lookup or real token verifier. The only dependency outside
the module is Node's standard library.

| Phase | Required input and result |
| --- | --- |
| Enroll | Operator names a synthetic IAP subject and records the current notice. A random reference expires in ten minutes, including pending time. This lifetime is a test assumption. |
| Begin | Exact origin, trusted context, consent and a verified IAP assertion. Require the reference for a new pair. Limit the subject to six starts in a rolling minute across tabs. |
| Exchange | Consume the challenge before awaiting verification. Check the same IAP subject, browser binding, Firebase project, Google provider, UID, name, account status and time. Repeat freshness checks after the lookup. The first success stores a pending pair and returns only a pending flag. |
| Confirm | Operator checks both identifiers and the reference privately, then assigns one explicit role. Enforce one-to-one mapping, including pending reservations. A pending, expired or withdrawn pair cannot start an app session. |
| Re-enter | New challenge and verified authentication strictly after approval or any grant change, at most five minutes old. Use explicit seconds for assertion times and account revocation cutoff, milliseconds for the authority clock. Reject clock rollback. |
| Resolve | Check current IAP subject, scope, account status, grant generation and required role. Owner and reviewer are separate permissions. Only trusted server code receives the private principal. A session ends at the earliest of the two assertion expiries and 15 minutes. |
| Exit or change | End the matching session by scope and secret. Grant changes invalidate all previous sessions for the subject. Withdrawal keeps the binding and requires explicit re-invitation. Recheck state before returning an in-flight principal. |

The harness stores digests for references, challenges, browser bindings,
used login proofs and session secrets. The opaque session secret and
independent scope are for the future server adapter. Operator cleanup
removes expired records and retains used proof digests until proof expiry.
No test calls a provider or starts a local service.

## Evidence and remaining work

Run `node --test functions/test/sandbox-identity-contract.test.js` from
the repository root. The [tests](../../functions/test/sandbox-identity-contract.test.js)
check each missing and mismatched target field before verifier creation.
Two simultaneous claims on one UID yield one pending reservation. Two
exchanges sharing a challenge or login proof yield one session. Changes
during the account lookup deny issuance or disclosure. Unknown status,
a wrong pair and failed verification return no private result.

The synchronous state changes cover a **single in-memory authority**.
They do not establish atomicity across processes, signature verification,
real callback behavior, consent collection, cookie security or durable
cleanup. The next stage is [3AE](D2-sandbox-option-a-plan.md#offline-implementation-sequence).
Keep operator methods off browser routes, resolve roles from server policy,
supply a trusted context and filter all private fields before responding.
Recheck shared policy at commit and disclosure in 3AF. Prove multi-worker
consumption and charge the new reads, writes and cleanup before 3AG.

## Status log

2027-01-01. Merged PR211 at f2cd797. All 14 focused tests passed.
Windows suites passed 578 Node tests with seven skips and 443 Python
tests with four skips. Rebuilt the existing loopback trial temporarily
and verified 25 assets and 56 server files. Its manifest SHA-256 remained
`ed4704157f9dec548b7b856b9845aac1bb08240c110fb919008380f284180349`.
The offline contract was absent from that build. The installed preview
and fallback were untouched. Values automation was disabled, normal
mode stayed isolated and no infrastructure was activated.
