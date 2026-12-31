# Stage 3Y | A returning visitor and an occupied profile

## Approved plan

Follow [Stage 3X](D2-sandbox-reinvitation.md). Use two installed trial
workers, two isolated Chrome contexts, a second tab in the first context
and a disposable emulator with the full typed archive. Keep an old
dashboard open through withdrawal, let another visitor adopt the same
profile, then re-invite the first visitor. Require a new sign-in and
verify that the former profile is unavailable, a different profile can
be adopted and the stale tab cannot act on either binding. Check what
happens to both dashboards on refresh, verify the new holder's access
and compare imported history. Resolve defects within this offline flow.

Use synthetic sign-in only. Keep the installed preview, fallback and
normal mode untouched. No infrastructure activation, real invitations,
provider calls or Values automation.

## Browser findings

The original picker and dashboard run unmodified. This rehearsal uses the
[intercepted sign-in adapter](../../scripts/stage3/interface-access.js)
with the same reserved origin as [3U](D2-sandbox-interface-access.md).
The two visitors use separate browser contexts. The first visitor's tabs
share the Secure, HttpOnly session cookie but keep separate in-memory views.

In a small reproduction the newly signed-in tab returned to the picker
while an idle tab still displayed the previous dashboard. Its next
refresh returned HTTP 403. The new cookie no longer matched the previous
document's request token. Fixing sign-in alone then left the original tab
offering a picker even after adoption succeeded in the other tab.

On successful sign-in and adoption, the adapter now signals the existing
cross-tab channel with an event name only. Other tabs clear the old
view and reload their state through authenticated requests. A resumed
session never broadcasts another adoption. If a tab missed the sign-in
notification, the gateway still refuses its request and marks the token
mismatch in the response. That tab reloads without replaying the request
or forcing other tabs out. An ordinary 403 does not trigger this recovery.

The [gateway](../../scripts/stage3/access-rehearsal.js) binds each
simulated proof to the generation at authentication. Only the authenticated
generation selects the corresponding test login for the packaged worker.
The driver preserves both old logins when loading the new one. It restarts
both workers because their synthetic verification tables are fixed at
startup. Chrome, its tabs, the emulator and the second holder's session
stay open. A restart is a test fixture constraint.

## Reproduction

Use the [3V setup](D2-sandbox-transfer.md#reproduction) for the two
offline trial installations, local Chrome and Node dependencies. Use a
new empty loopback emulator with the sandbox emulator rules. From the
feature worktree run the following commands in PowerShell. Keep temporary
files on A. Run the return scenario on its own disposable copy.

    $env:GCLOUD_PROJECT = 'demo-isr-sandbox'
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:18169'
    $archive = 'A:\ISR\mvp\dbbackup\d1-20261114-123138'
    node scripts/stage3/interface-browser.js
    if ($LASTEXITCODE) { throw 'Interface regression failed' }
    python -B scripts/stage3/restore_trial.py restore --transfer --backup $archive
    if ($LASTEXITCODE) { throw 'Incomplete restore' }
    node scripts/stage3/transfer-browser.js --return $one $two
    if ($LASTEXITCODE) { throw 'Return rehearsal failed' }

Stop the emulator without export. The driver rejects an unexpected
manifest or pre-existing sandbox overlays other than the roster. It checks each original
path and update time before and after the browser session.

## Results

| Check | Observed |
| --- | --- |
| Initial inventory | The archive pin matched. Restoration and read-back verified all 24,953 documents and 92 additional roster chunks for 9,150 profiles. |
| Withdrawal | Visitor A adopted #4186. A second tab could not sign in while withdrawn. A's idle dashboard remained open. Visitor B adopted #4186 with a different lease. |
| Re-invitation | Both workers denied A's old session and release requests with 401. Signing in again required consent. A had no adoption. Both tabs showed #4186 as adopted and disabled. |
| New adoption | A chose #3976 once. Both tabs displayed its name without a manual reload. B reloaded and still saw #4186. Both bindings and B's lease retained their exact update times. |
| Missed notification | The separate in-memory Chrome test suppressed cross-tab messages. The next refresh was denied with 403 and the stale dashboard returned to the picker. The other tab could still adopt. |
| History | All 24,953 imported paths and versions matched after the rehearsal. The budget ledger remained open. |

## Limits and next step

An idle dashboard can still display previously rendered information
until sign-in elsewhere, a request, a visibility check or expiry. This
test provides no instantaneous remote screen clearing. No real identity
provider, hosted session service or deployment was involved. The browser
changes live in the offline adapter. The existing installed preview and
trial worker packages are unchanged.

Before external testing, exercise a delayed old response arriving after a
new sign-in. Verify that it cannot clear the new session or interrupt a
new draft and that an offline tab reconnects to the right holder. Keep
the [activation checklist](D2-sandbox-activation-review.md#activation-checklist-in-order)
on hold.

## Status log

2026-12-31. Merged PR206 at 437ecde. Both Chrome rehearsals passed.
The Windows suites passed 562 Node and 443 Python tests with seven and
four skips respectively. Stopped both workers and the disposable emulator
without export. Verified all three ports closed and Values automation
disabled. No provider calls, normal-mode access or infrastructure changes.
