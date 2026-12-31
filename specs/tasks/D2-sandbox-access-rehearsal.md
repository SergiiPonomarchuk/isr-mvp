# Stage 3T | Private access rehearsal

## Approved plan

Follow the [3S recommendation](D2-sandbox-activation-review.md#recommended-stage-3t)
and [session contract](D2-sandbox-trial-controls.md#authentication-and-application-boundary).
Exercise a simulated private gateway with two isolated Node workers,
the existing account and command handlers, synthetic identities and an
in-memory session and operation store. Test consent, one-use challenges,
target and origin checks, expiry, all assets, all command roles,
revocation before commit and disclosure, and logout with occupied watch
slots. Verify browser cookie behavior with intercepted requests only.
Record a pass/fail matrix and what still needs approval.

Keep the trial package and preview unchanged. No external authentication,
provider calls, live or emulator data, normal mode, infrastructure changes,
invitations or Values automation. This is a test fixture only.

## Decision

**Pass for the simulated access contract. External testing stays closed.**
The gateway allowed only the sign-in shell before authorization, enforced
all four role combinations on both workers, blocked stale access and
preserved logout under the chosen load. The private browser route and
a real identity verifier still need separate review and approval.

## What ran

[The driver](../../functions/test/sandbox-access-rehearsal.test.js)
builds a new trial bundle in temporary storage and verifies that the
fixture stays outside the trial server manifest. [The mock gateway](../../scripts/stage3/access-rehearsal.js)
accepts a driver-issued private connection reference separate from
request fields. It exchanges a one-use synthetic assertion through
[accountIdentity](../../scripts/stage2/account.js), binds the session
to that connection and uses shared in-memory grants, views, simulated
leases and a controllable clock. The two [worker threads](../../scripts/stage3/access-worker.js)
each host a distinct [service](../../scripts/stage2/service.js)
instance without opening a socket. Reader commands cross the real
service parsing, authorization and response checks. The parent supplies
identity and session callbacks and records simulated operations instead
of contacting a database. The controller owns all login decisions.
The two workers have no independent persistent authentication stores.

[The browser check](../../scripts/stage3/access-browser.js) uses two
fresh Chrome tabs and intercepts all requests to a reserved invalid
origin. Other hosts are blocked. Chrome receives an HttpOnly cookie
via the intercepted response. The driver supplies the consent and
identity exchange, then inspects the protected frame bytes. Trial
assets are returned as inert bytes. This tests browser requests and
cookie handling. The sign-in shell is a placeholder and the existing
interface has no external authentication adapter.

## Acceptance matrix

| Check | Result | Observation |
| --- | --- | --- |
| Target and assets | Pass | Refused an unrecognized private connection, wrong origin or host and forwarding headers. Only the shell was visible at root before login. All 24 other routes including the frame were blocked before login and after revocation. All 25 authorized responses matched the rebuilt bytes. Unknown paths were denied. |
| Consent and login | Pass | Refused missing affirmative consent, mismatched connection or challenge, expired and reused proofs. Two simultaneous attempts with the same pair yielded one success and one denial. The seventh challenge in the minute was throttled. |
| Identity and grants | Pass | Denied unverified, expired, revoked, disabled, stale, future, wrong-audience, wrong-issuer, wrong-provider, unnamed or unknown identities. Required an enabled invitation and a valid grant epoch. Changing the epoch invalidated an outstanding proof, both workers' sessions and the old view. |
| Reader requests | Pass | Denied invalid origin, content type, cross-session CSRF token, foreign view, malformed JSON, oversized body, local entry, unknown command, client-supplied owner flag and missing lease. |
| Command roles | Pass | 140 of 140 decisions matched. See counts below. |
| Revocation and disclosure | Pass | Withdrawal before the simulated commit recorded no post. Losing the owner role after dispatch withheld the export. A lease released on the other worker before disclosure withheld a previously accepted reply. No automatic resubmission. |
| Login and lease | Pass | The session worked at 899,999 ms and expired at 900,000 ms. Reauthentication recovered the original 30-minute lease. When simulated release failed, logout still denied access. The orphaned lease expired independently. |
| Watch pressure | Pass | Held six watches and eight ordinary requests. Refused a duplicate watch, a seventh watch and excess ordinary work. Logout through the other worker succeeded, cleared the cookie and canceled the first watch. Revocation canceled the second. The remaining four reached the simulated 90-second deadline. All slots returned. |
| Two Chrome tabs | Pass | Verified Secure, HttpOnly, Strict, host-only cookie and root path. JavaScript could not read the cookie. Missing CSRF blocked logout. Valid logout removed the cookie and blocked the other tab. A fresh login rejected the old request credentials. Withdrawal denied both tabs with no local or session storage entries. |

### Entry decisions

| Enabled invited account with valid lease | Admitted | Denied |
| --- | ---: | ---: |
| Ordinary visitor | 28 | 7 |
| Reviewer only | 30 | 5 |
| Owner only | 33 | 2 |
| Owner and reviewer | 35 | 0 |
| **Total** | **126** | **14** |

Each row traverses the five visitor, 23 participant, five owner and two
reviewer commands, alternating workers. This checks entry privileges.
Domain validation, voting eligibility, reviewer independence, profile
uniqueness and transactional behavior still belong to the existing
sandbox implementation. Combined grants are a coverage case only.

### Limits and next decisions

- The 60-second challenge, five-minute recent-login bound, six challenge
  starts per private connection per minute and one watch per account
  (six total) are test choices. Fourteen ordinary slots leave two of
  sixteen for exit. Simulated load and gateway admission do not establish
  spare capacity at a real proxy. No pricing or quota changes.
- The fixture trusts fabricated verifier results. There is no signature
  verification, Google callback, real TLS, network ingress, distributed
  session durability, backup, live telemetry or new Firestore behavior.
  Expiry and access withdrawal are simulated. A real access change needs
  durable policy and token revocation, including pending confirmations.
- **Recommended Stage 3U, offline.** Exercise the original adoption and
  work-frame interface behind an intercepted test origin with an interactive
  simulated sign-in. Test reload, expiry, reauthentication, sign-out and
  permission changes in two tabs. Check that neither the frame nor browser
  storage receives account credentials. Preserve the local preview and the
  current trial package. No real identities or network endpoints.
- Keep the [3S checklist](D2-sandbox-activation-review.md#activation-checklist-in-order)
  open. Require an exact private browser route, costs and access policy,
  consent and retention terms, named operators, approved project and
  billing, authentication and private deployment, load and restoration
  evidence, then separate two-account and window approvals. No activation
  decision is needed to continue offline.

## Reproduction

Use Node 22 with the repository's functions dependencies installed.
For the separate Chrome check also include the local Playwright
installation on NODE_PATH and set STAGE_CHROME to the Chrome executable.
From the worktree root in PowerShell run the following commands.

    node --test functions/test/sandbox-access-rehearsal.test.js
    if ($LASTEXITCODE) { throw 'Access checks failed' }
    node scripts/stage3/access-browser.js
    if ($LASTEXITCODE) { throw 'Browser checks failed' }

Neither command needs an emulator, provider, credentials or listening
service. Each removes its own temporary bundle on completion.

## Status log

2026-12-31. PR201 merged at 04dfc74. Nine focused tests and the separate
two-tab Chrome exercise passed. Fixed a fixture check that replaced a
role refusal with a session denial. The final Windows suites passed 550
Node and 443 Python tests with seven and four skips. No infrastructure
changes, normal-mode access, provider calls or Values task activation.
