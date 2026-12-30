# Bilim Stage 3L | Interrupted renewals and reconnect bursts

## Approved plan

Continue [Stage 3K](D2-sandbox-continuity.md) offline with three browser
tabs sharing one synthetic login. Lose a renewal before delivery and after
commit. Recover only by checking the current session with bounded delays.
Never replay a mutation or extend an unverified lease. Preserve revocation,
expiry and explicit quota refusal.

Interrupt concurrent watches, verify message counts and exercise the real
three-open and twelve-start account limits. Verify quiet refusal, recovery
after the rolling window and safe release under daily quota pressure.
Use a fresh deny-rule demo emulator on loopback only. Leave infrastructure,
normal data, local previews and disabled Values automation alone.

## Observed behavior

The earlier browser reset the whole page after any failed renewal.
It now keeps the original expiry timer running while checking the session
after a transport error or HTTP 503. Delays are one, two and four seconds.
Only a current, unexpired binding for the same lease can rearm the timer.
A request blocked before delivery may leave the deadline unchanged. The
next ordinary ten-minute interval is the next chance to extend it.
A refused check, a different lease or exhausted attempts clear the old
view. No message, vote or renewal is replayed. A session lookup still
consumes ledger operations.

## Exercise

Run the [Stage 3K setup](D2-sandbox-continuity.md#reproduction) on a fresh
empty emulator with the additional argument below.

    node scripts/stage3/continuity.js --burst

[Chrome fixture](../../scripts/stage3/reconnect.js) uses one browser
context, three independent views, two synthetic people, one HTTP worker
and one discussion. Advance the shared browser and adoption clocks ten
minutes. The watch limit runs on real wall time. Hold and discard all three
successful notification responses together after each of two messages.

| Check | Observed |
| --- | --- |
| Renewal | One blocked before dispatch, one response lost after HTTP 200, one delivered. Three attempts, two extra session lookups, same lease and no new identification. |
| Concurrent limit | Three subscribed tabs. An additional request returned 429. |
| First interruption | Three original subscriptions, three catch-up requests and three new subscriptions used nine starts. |
| Second interruption | Three catch-ups reached twelve. All three new subscriptions received 429. No automatic retries or stranded slots. |
| Recovery | A third post arrived during throttling. After the newest start aged out, simultaneous focus events restored three subscriptions. Each tab displayed all three messages exactly once. Closing the tabs freed all slots. |
| Daily pressure | Set the disposable ledger to 39,800 reads and 15,800 writes with zero deletes. Renewal returned 429 without extending the lease. Session lookup, release and confirmation succeeded. Final counts were 39,837 / 15,807 / 2. |

The daily pressure row is a separate injected starting balance, not the
cost of the preceding workload. It tests the server directly. No external
browser requests occurred. Unit tests cover prolonged loss, invalid
bindings, expiry, canceled views and refusal without mutation retries.

## Remaining limitation

After a quota refusal an idle visitor can miss changes until focus or
Refresh. Three continuously visible tabs were simulated with headless
Chrome. Background suspension and device sleep may behave differently.
Next test a visible paused-notification indicator and explicit resumption
after throttling, including hidden tabs and permission changes during the
gap. Keep infrastructure on hold.

## Status log

2026-12-30. PR193 merged at f905ece. The three-tab exercise passed.
No infrastructure, persistent preview, normal data or Values task changes.
The Stage 3K regression passed six renewals, revocation, replacement and expiry. Windows passed 525 Node and 443 Python tests with seven and four skips respectively.
