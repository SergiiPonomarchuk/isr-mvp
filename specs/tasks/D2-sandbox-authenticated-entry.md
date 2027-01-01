# Stage 3AE | Offline authenticated entry for the original Bilim interface

## Approved scope

Follow the [Option A plan](D2-sandbox-option-a-plan.md) and [3AD contract](D2-sandbox-identity-contract.md)
after PR212. Run a separate request adapter with two Node worker threads,
one shared synthetic identity authority and an in-memory operation double.
Use the [3U interface](D2-sandbox-interface-access.md) in intercepted
Chrome tabs. Keep the installed preview, fallback, original prototype
and package entry guards intact. No listening service, real credentials,
database, cloud activation, normal-mode connection, provider call or
scheduled Values work.

## Plan and acceptance

1. Pin the synthetic origin and target. Check the verified edge before
   the consent shell, return pending only on first pairing and require
   operator approval and a new login. Test single-use challenge races,
   rejected identities, browser binding, session context, CSRF and exit.
2. Protect all 25 manifest assets. Keep the original picker and opaque
   dashboard with a self-contained frame. Remove emulator configuration
   from the in-memory browser assets. Test CSP, frame and storage isolation.
3. Use the existing command authorization and response projection.
   Repeat the [3T matrix](D2-sandbox-access-rehearsal.md#entry-decisions)
   with a valid adoption, 35 commands and four explicit role combinations.
   Require 126 admissions and 14 denials. Test domain denials separately.
4. Exercise two tabs on different workers, reload, expiry, reauthentication,
   dropped or delayed responses, role changes and sign-out. Require fresh
   checks before simulated operations and before disclosure. Record the
   scope of worker and browser evidence and defer durable storage to 3AF.

## Entry and trust boundaries

The proposed service would check the trusted IAP assertion before
returning even the consent page. A separate application session requires
the paired Firebase account and current invitation. This exercise uses
the pinned synthetic target at `https://bilim.invalid` with all browser
requests intercepted. There is no hosted configuration or remote route.

- The [entry adapter](../../scripts/stage3/authenticated-entry.js)
  accepts a harness-issued connection independent of request fields.
  The [fixture](../../scripts/stage3/entry-fixture.js) supplies signed-in
  identity doubles, a clock, the fictional #4186 profile and operation
  receipts. The browser cannot set the subject, proof, grant or clock.
- Each tab routes to a separate [worker](../../scripts/stage3/entry-worker.js).
  Both parse requests, enforce exact origin, bounded JSON, field names,
  CSRF and view checks, call the [original authorization function](../../scripts/stage2/service.js)
  and apply [response projection](../../scripts/stage2/responses.js).
  The broker holds shared state and sends only the required capabilities
  to the command gate. The worker never receives the session cookie.
- The [identity contract](../../scripts/stage3/identity-contract.js)
  supplies an ingress check independent of app login. Initial pairing
  returns HTTP 202 with a pending flag and no session. A fresh exchange
  after private confirmation sets a scoped host-only, Secure, HttpOnly,
  Strict cookie. Context recovery gives the signed-in top window CSRF
  and scope. Identify returns the view and deadline. Exit invalidates
  access first, including when the mock profile release fails.
- The adapter checks the hash of each original asset before preparing
  the in-memory copy. It pins the reserved origin and synthetic project,
  removes the emulator config factory and shares the [3U renderer](../../scripts/stage3/interface-access.js).
  The picker stays in the top window. The opaque dashboard gets its 16
  scripts, stylesheet and image together, under a per-response nonce.
  The frame cannot connect directly to the service.

## Test results

| Explicit synthetic permissions | Admitted | Denied |
| --- | ---: | ---: |
| Participant only | 28 | 7 |
| Reviewer only | 30 | 5 |
| Owner only | 33 | 2 |
| Owner and reviewer, coverage case only | 35 | 0 |
| Total | 126 | 14 |

The [eight regression tests](../../functions/test/sandbox-authenticated-entry.test.js)
exercise all 25 routes before login, after login and after withdrawal.
Only the consent page is available to a verified unpaired subject.
An unverified edge cannot reach it. Two workers racing one challenge
obtained one pending result, and after confirmation one session on
a new challenge. Foreign contexts, wrong accounts, forged identity or
role fields, local enter, unsupported commands and old CSRF values failed.

The matrix counts **entry decisions**, independent of completing a
business operation. Separate negative cases check competing adoption,
another account's lease, nonmember posting, Join after voting support
and self-review. Join uses the [existing cutoff](../../functions/sandbox/join-cutoff.js).
The other domain checks use limited doubles. A change before the simulated
commit suppressed a post. Withdrawal of access before disclosure blocked
an already prepared dashboard or frame. Sign-out on one worker also
withheld an in-flight reply on the other.

### Browser evidence and fixes

[Chrome rehearsal](../../scripts/stage3/entry-browser.js) used two tabs
sharing a browser context. Pending confirmation and a dropped login
response disclosed no directory. After fresh login, both dashboards and
reload used one adoption. Advancing time past 15 minutes reset both tabs.
Signing back in restored the still-valid profile. Removing ownership and
refreshing one tab reset both. Both menus lost Moderation after the next
login. Signing out from the second tab cleared both and released the
profile. Withdrawal prevented the next login.

- After expiry and a role change, an older cookie survived sign-out.
  When a shell request contains its invalidated login cookie, the response
  now expires just that name. Chrome finished sign-out with zero cookies.
  Delayed expiry and logout cannot delete a newer scoped cookie.
- Playwright's service-worker blocking shim tried to access the forbidden
  service-worker API in each opaque frame. Use a fresh context with
  `worker-src 'none'`, monitor service workers and check registration
  counts directly. The clean run had zero unexpected hosts, frame
  subrequests, page errors or policy violations. The probes found no
  private identifiers in frame messages, readable cookies or persistent
  browser storage.

## Reproduction

From the feature worktree root use Node 22, installed functions modules,
local Playwright on NODE_PATH and a local Chrome executable. The tests
remove their own temporary bundle. No emulator or key is needed.

```powershell
$env:STAGE_CHROME = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node --test functions/test/sandbox-authenticated-entry.test.js
if ($LASTEXITCODE) { throw 'Entry checks failed' }
node scripts/stage3/entry-browser.js
if ($LASTEXITCODE) { throw 'Interface checks failed' }
```

## Limits and next step

These two threads share a single volatile authority and synchronous
operation double. The driver represents browser binding and the
verification service. There is no proof yet of real redirects, signature
validation, durable grants, independent process races, transaction costs
or hosted availability. The 35 commands were checked for access with
minimal payloads. A passing matrix does not certify business outcomes.

Next, [3AF](D2-sandbox-option-a-plan.md#offline-implementation-sequence)
should use target-independent business handlers and shared session,
admission and budget records on a disposable sandbox emulator. Prove
single adoption, transaction and disclosure denial, shared cleanup and
membership and ISR parity. Keep activation and real authentication closed.

## Status log

2027-01-01. The first GitHub Node jobs could not load the existing
Firestore module from Stage 2. The local shared NODE_PATH masked the
missing test bootstrap. Aligned it with the 3T tests so CI and both
worker threads can resolve dependencies installed under functions.
No SDK client is constructed by this import.

2027-01-01. Merged PR212 at 8b39b47. Eight focused tests and two consecutive
final two-tab Chrome rehearsals passed. The previous 3U browser rehearsal
also passed. Windows suites passed 586 Node tests with seven skips and
443 Python tests with four skips. The original 25 browser assets and
56 server files matched the previous loopback manifest SHA-256
`ed4704157f9dec548b7b856b9845aac1bb08240c110fb919008380f284180349`.
Values automation was verified disabled. No cloud activation, real
identity, provider, emulator or normal-mode activity.
