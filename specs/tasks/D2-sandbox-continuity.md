# Bilim Stage 3K | Lease and notification continuity

## Approved plan

Use the guarded disposable emulator and synthetic accounts only. Reproduce
the [Stage 3J](D2-sandbox-admission.md) original lease boundary in the
account interface. Advance test clocks across renewal and expiry, check
visible messages, a lost watch response, policy revocation and recovery.
Test that replacement leases and independent views cannot reuse old grants.
Avoid automatic retries of writes or authorization failures. Repeat the
two-process checks. No external activation, providers, normal data, changes
to persistent previews or Values automation.

## What failed on PR192

A visitor with an open discussion renewed the same adoption three times.
Each renewal returned HTTP 200. The current adoption was valid, but the
topic grant still carried its original expiry. The first wait ended and
the next returned 403. Chrome missed the new post until another refresh.

## Changes

The shared topic grant now lasts at most until the view expires. It is
bound to the verified login, access generation, view, topic and exact lease
ID. The existing adoption listener checks that ID and the current deadline.
An extension replaces the pending lease timer. Session expiry and the
90-second watch deadline still bound each request. A late reconnect must
also pass the session transaction before receiving its change flag. Reading
content still requires a separate authorized request. Support prompts retain
their original two-minute deadline. An old grant may remain in storage
until the session expires even after its lease becomes unusable.

The single-process sandbox updates its matching in-memory topic grants on
successful renewal, capped at the session deadline. The installed preview
and fallback were left on their existing packages.

A dropped watch or a 503 can retry the same displayed version after one,
two and four seconds. Cancellation, hiding the tab, replacing the frame,
authorization failure and quota refusal stop the retry sequence. Recovery
after repeated failures still uses focus or manual refresh. Message and
vote submissions have no new retry behavior. Each retry is subject to
the existing watch budget and can consume additional operations.

## Verification

[Chrome exercise](../../scripts/stage3/continuity.js) with a synthetic
reader and writer, one discussion and a fresh emulator. Browser and
server lease clocks begin near 30 minutes behind wall time. Advancing
both in ten-minute steps runs the browser's actual renewal interval. The
test waits past the original timestamp on the real clock as well. HTTP
requests, Firestore notifications and browser rendering are real. This
simulates an hour of lease activity. It does not measure an uninterrupted
hour of idle traffic or establish a new cost estimate.

| Exercise | Observed result |
| --- | --- |
| Lease renewal | Six renewals retained the original lease ID. A new message appeared after the first 30 minutes. |
| Connection loss | The test discarded a successful watch response after the second message committed. Chrome recovered the message without a manual reload. |
| Visible continuity | Three message cards appeared once each after six renewals. The browser made five watch requests and no external requests. |
| Access revoked during a watch | The pending watch returned 401 and the private frame disappeared. The old view remained invalid after permission was restored. |
| New view and new lease | A fresh view needed a new detail read. The prior lease could not deliver a change after release and readoption. An expired lease could not renew. |
| Two processes | Separate accounts, reply and replay, stale access, worker restart, late refresh, revocation and logout passed. |
| Offline unit tests | Verified retry exhaustion, lost body, no retry on 401, 403, 429 or uncertain post, local lease scope, and separate confirmation expiry. |

## Reproduction

Use the [Stage 3F disposable setup](D2-sandbox-workers.md#reproduction)
on loopback 18169 with the sandbox deny rules. Set STAGE_CHROME to local
Chrome and include Playwright and functions dependencies on NODE_PATH.
Start each command with a fresh empty instance.

    node scripts/stage3/continuity.js
    node scripts/stage3/workers.js --sessions

The next offline check should measure reconnection bursts across multiple
tabs under the per-account start limit, including loss of connectivity
during a renewal. The current browser clears the session on failed renewal.
Keep external infrastructure on hold.

## Status log

2026-12-30. PR192 merged at `791b181`. The original defect reproduced
on the merged version. Two Chrome runs passed after the fix. The focused
two-process run passed. Disposable listeners stopped. Normal data, provider
access, deployed infrastructure and scheduled Values work remained untouched.
Windows passed 523 Node and 443 Python tests with seven and four skips respectively.
