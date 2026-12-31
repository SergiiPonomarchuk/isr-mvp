# Stage 3Z | Delayed replies and drafts after sign-in

## Approved plan

Follow the [Stage 3Y return test](D2-sandbox-return-browser.md#limits-and-next-step)
and keep the [Stage 3R draft boundary](D2-sandbox-reliability.md#draft-and-identity-boundary).
Use the original picker, dashboard and discussion composer under intercepted
Chrome with the two offline worker threads, simulated authentication and
synthetic in-memory records. Delay requests and responses across withdrawal
and a new login. Verify that an old tab cannot end the later login, erase a
new draft or transfer content from a previous profile. Exercise a disconnected
tab that misses cross-tab events, recovery under the new adoption and
a failed send followed by explicit retry. Check for unintended dispatches.

Correct defects in the offline adapter, preserve ordinary same-session
sign-out, and keep drafts in the current frame only. No hosting, real
accounts, provider calls, database access, preview changes or Values tasks.

## Reproduction and correction

Before the fix an old dashboard request arriving after a new sign-in
returned 401. Its tab broadcast an expiry to every open sandbox tab.
The newly authenticated tab navigated away from its draft. A delayed
logout also carried a deletion for the fixed cookie name shared by every
login. Filtering JavaScript events alone cannot protect a cookie from an
HTTP response.

In the [offline gateway](../../scripts/stage3/access-rehearsal.js), a
new login retires earlier sessions on that simulated connection. Each
login has a separate random, non-secret identifier. The cookie uses
`__Host-bilim-<scope>` with an independent random value, Secure, HttpOnly,
SameSite=Strict, Path=/, no Domain and a 15-minute lifetime. Late logout
or expiry can clear only the old name. The gateway requires one valid
name and value pair for the connection, plus the existing policy, origin,
request token and view checks. An invalid leftover cookie cannot restore
access. The raw cookie is never sent to the dashboard.

The [adapter](../../scripts/stage3/interface-access.js) limits expiry,
adoption, release and sign-out messages to tabs from the same login. A
global sign-in notice triggers a same-origin session check. Only a
changed or invalid login requires a reset. Going offline suspends the
frame. When connectivity returns the existing read-only lease check
must succeed before the frame is shown again. A changed login starts
with a clean view. The active login can keep its in-memory draft without
persisting the old visitor's text.

This is a proposed change to the fixed cookie name in the
[activation checklist](D2-sandbox-activation-review.md#activation-checklist-in-order).
It applies only to the offline rehearsal. Review the cookie format, limits
and session replacement policy before implementing any hosted gateway.

## Browser checks

The [Chrome driver](../../scripts/stage3/late-browser.js) uses one
browser context, one tab per worker and a synthetic discussion. The
first tab misses broadcasts. After withdrawal and re-invitation the second
tab signs in, adopts #3976 instead of #4186, opens the original composer
and enters a new draft. The driver then releases the delayed traffic or
reconnects the first tab.

| Scenario | Observed in Chrome |
| --- | --- |
| Old dashboard request reaches the gateway late | 401 resets the old view. The fresh editor stays mounted. |
| Old release response arrives late | Its 200 response cannot trigger a reload of the new login. |
| Old logout response arrives late | The fresh cookie survives the old deletion. A new post still succeeds. |
| Tab offline during replacement | The old tab returns to #3976 and a blank composer. No previous draft is transferred. |
| Send interrupted before dispatch | The fresh draft survives the connection check and manual refresh. Only explicit retry sends it, using the same operation ID. |

Each scenario checks zero automatic submissions, one accepted mock post,
the exact new lease and draft, no navigation in the fresh tab during
old-tab recovery, and no browser errors or unexpected origins.

## Reproduction

Use Node 22, the project dependencies, local Playwright and STAGE_CHROME
as in [3U](D2-sandbox-interface-access.md#reproduction). Run from the
worktree root with temporary storage on drive A.

    node --test functions/test/sandbox-access-rehearsal.test.js
    if ($LASTEXITCODE) { throw 'Access regression failed' }
    foreach ($driver in 'access-browser','interface-browser','late-browser') {
      node "scripts/stage3/$driver.js"
      if ($LASTEXITCODE) { throw "Failed $driver" }
    }

The reserved origin is intercepted. Disconnection is simulated by
aborting requests and delivering browser offline and online events.
The fixture adds one discussion to authorized responses. Posting counts
represent worker dispatches in memory. This does not measure Firestore
costs, an actual outage, real Google authentication or hosted infrastructure.
Drafts still end with the frame, lease or authorized session. An idle tab
can show already rendered content until it detects a change.

The pointer-driven test occasionally failed to open the discussion list
in the reconnected tab. The driver waits for a populated preview, uses
Enter on the original Discussions button and waits for the modal. Three
consecutive runs passed with this path. The cause of the intermittent
pointer failure remains unconfirmed. No change to the prototype's
navigation controls was made.

## Status log

2026-12-31. PR207 merged at cf5ce3f. All four late-delivery and
reconnection scenarios passed on each of three consecutive runs.
The original access and interface browser regressions also passed.
Windows suites passed 563 Node and 443 Python tests with seven and
four skips respectively. Verified Values disabled. No provider or
database calls, infrastructure activation or changes to either preview.

Next consolidate external-testing readiness, including the difference
between offline controls and installed or hosted behavior. Include a
pointer-navigation check and the session cookie decision in that review.
Keep infrastructure activation on hold.
