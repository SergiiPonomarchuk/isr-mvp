# Stage 3U | Simulated sign-in through the original interface

## Approved plan

Follow the [3T decision](D2-sandbox-access-rehearsal.md#limits-and-next-decisions).
Run the original adoption picker, session bridge and opaque dashboard
in two intercepted Chrome tabs. Add an interactive simulated sign-in
for this exercise only. Use synthetic identities and an in-memory profile.
Verify consent, adoption, reload, login expiry, reauthentication, sign-out,
access changes, cross-tab behavior and credential separation. Keep the
packaged candidate and preview intact. No network endpoints, providers,
database access, infrastructure changes, normal mode or Values automation.

## Decision

**Pass for simulated sign-in through the original interface.** Keep
external testing closed. The browser exposed an asset-loading problem
that [3T](D2-sandbox-access-rehearsal.md) could not observe by fetching
inert bytes. The correction runs only inside this intercepted rehearsal.

## What the browser found

After login and adoption, the authenticated frame document loaded.
Its 16 scripts, stylesheet and logo all returned 403. The sandboxed
frame has an opaque origin. Its subrequests could not use the top
window's Strict cookie. Authorizing each file separately from a
signed-in top window had passed in 3T.

The [test adapter](../../scripts/stage3/interface-access.js) now serves
the original frame with its 18 dependencies in the authorized response.
It preserves script order, uses a fresh script nonce, embeds the logo
and stylesheet, and denies frame connections and workers. The iframe
retains only `allow-scripts`. The cookie remains Secure, HttpOnly and
SameSite=Strict. The assembled response measured **908,141 bytes** before
compression on Windows. Repeated loads and hosted transfer costs are
unmeasured. Direct top-level requests for the frame are refused by the
driver using browser navigation metadata.

The driver also adapts the session bridge in memory for same-origin
CSRF recovery after reload, a sign-in deadline while the picker is
idle, and a cross-tab reset on a 401. The original adoption picker,
dashboard scripts and account controls run with the intercepted origin.
The adapter leaves the built files, installed preview and fallback
unchanged. The preliminary consent screen is for synthetic testing only.

## Acceptance on Windows

[Chrome](../../scripts/stage3/interface-browser.js) used two tabs in a
fresh context with intercepted traffic, a reserved invalid origin,
two Node worker threads and the 3T mock gateway.
The synthetic identity initially had owner permission. The only profile
was a made-up row labeled Bilim Example (#4186), with no imported details
or history. Both server and browser time were advanced in the test.

| Exercise | Observed result |
| --- | --- |
| Consent and expiry | Continue started disabled. After consent the original picker listed one profile. A simulated 15-minute lapse returned the idle picker to sign-in. |
| Adoption and reload | Selected the synthetic profile in the picker. The original dashboard showed its name. A second tab and a reload restored the work area with only one adoption operation. |
| Login expiry with active adoption | Both dashboards disappeared at the 15-minute boundary. A fresh login restored the still-valid 30-minute adoption without another adopt command. The second tab resumed on reload. |
| Sign-out | The second tab used the dashboard menu to sign out. Both tabs cleared, the cookie disappeared and the next login required a new adoption. |
| Owner permission removed | After an epoch change, one dashboard refresh reset both tabs. New login retained the profile and both menus omitted Moderation. |
| Full withdrawal | One refresh cleared both tabs. A subsequent login attempt was denied. No polling or immediate remote push is assumed. An idle tab needs a detection event or expiry. |
| Credential isolation | No unexpected browser origins, frame subrequests, page errors or CSP errors. The frame had a null origin and could not read the parent document, cookies or web storage. The frame message probe detected no credential fields or session identifiers. Top-level JavaScript saw no cookie. Local and session storage, IndexedDB, Cache Storage and service worker registrations were empty at checkpoints. |

The [Node regression](../../functions/test/sandbox-access-rehearsal.test.js)
also compares all 16 decoded scripts with their generated equivalents,
checks the nonce changes between responses, verifies the picker and
rejects unsigned frame access, wrong-origin session recovery and attempts
to select the account in the login body. No actual Google credentials,
external TLS, durable session database or hosted proxy were tested.

## Reproduction

Use Node 22 and the [3T prerequisites](D2-sandbox-access-rehearsal.md#reproduction)
including local Playwright and STAGE_CHROME. From the worktree root run
the following PowerShell commands.

    node --test functions/test/sandbox-access-rehearsal.test.js
    if ($LASTEXITCODE) { throw 'Access checks failed' }
    node scripts/stage3/interface-browser.js
    if ($LASTEXITCODE) { throw 'Interface rehearsal failed' }

The test builds a temporary trial bundle and removes it on exit. No
listening port, emulator or provider credentials are required.

## Next step

**Proposed Stage 3V, offline.** Exercise the same interface with two
different simulated accounts in separate browser contexts against a
disposable sandbox emulator. Verify competition for the same profile,
release and transfer, attributed messages and withdrawal during an
active discussion. Verify the earlier holder cannot affect the new
holder's session. Preserve the original package and imported history.
Keep the [3S approvals](D2-sandbox-activation-review.md#activation-checklist-in-order)
open, including the private route, costs, real identity, operator and
retention terms, provisioning and invitations.

## Status log

2026-12-31. PR202 merged at 08a21f1. Reproduced 18 frame asset denials
and fixed delivery in the isolated test adapter. The two-tab browser
sequence and ten focused checks passed. The Windows suites passed 551
Node and 443 Python tests with seven and four skips. Values automation
remained disabled. No infrastructure, normal-mode or provider activity.
