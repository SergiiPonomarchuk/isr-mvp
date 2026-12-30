# Bilim Stage 3M | Paused notifications

## Approved plan

Continue [Stage 3L](D2-sandbox-reconnect.md) with a visible, accessible
pause notice and explicit resumption after throttling or exhausted network
retries. Keep watches bounded. Recheck the session before showing a
returning private view. Test three tabs, a hidden discussion, simulated
sleep and policy changes during the gap. Avoid mutation replay, background
polling and quota retry loops. Use disposable loopback data only. Leave
infrastructure, normal mode, previews and disabled Values automation alone.

## Behavior

A compact status banner above the sandbox frame offers Resume after a
watch receives 429 or exhausts the existing three transport retries. A
quota pause recommends waiting a minute. Concurrent slot and daily limits
can last longer. A second refusal displays the notice again. Focus alone
does not retry a paused subscription. The visitor can still use Refresh.
Resume disables the button during the session check and requests the last
displayed version of the same topic, so a missed change triggers a normal
authorized refresh. Each attempt costs a session check and, if permitted,
a watch plus any necessary refresh. No new polling interval was added.

Hiding or freezing the tab cancels the watch, removes the banner and hides
the private frame. Returning to a visible tab initiates a session check
before showing the frame and refreshing. A delayed response from a prior
visibility cycle cannot reopen it. Expiry, revocation and lease replacement
continue to clear the view. A visitor who remains on a paused page needs
to act to receive new posts.

## Reproduction

Follow the [Stage 3K setup](D2-sandbox-continuity.md#reproduction).
The [three-tab exercise](../../scripts/stage3/reconnect.js) uses a fresh
empty emulator and the real rolling minute for throttling.

    node scripts/stage3/continuity.js --burst

Chrome runs headless. Background visibility is simulated. The initial
Chrome lifecycle command emitted neither freeze nor resume in this
environment. The exercise therefore dispatches those events explicitly
and disables script execution between them using Chrome DevTools Protocol.
This checks the sandbox handlers and a missed post. It does not verify
physical sleep, operating system networking or mobile lifecycle behavior.

## Status log

2026-12-30. PR194 merged at a3d8af9. Three tabs displayed the notice
after the twelve-start limit. All three resumed after the rolling minute
and displayed each of three messages once. The background and simulated
sleep gaps each delivered one missed post on return. Revocation while
hidden removed the frame without a new detail read or watch. The daily
reserve still allowed release. Zero external browser requests.

Nine focused tests passed, including double Resume, a revoked session and
a stale response after freeze. The first parallel full run hit the unrelated
Contribution fixture's one-minute session deadline. No timeout was changed.
