# Stage 3V | Independent visitors in Bilim

## Approved plan

Follow the [3U proposal](D2-sandbox-interface-access.md#next-step).
Use two separate Chrome contexts with synthetic logins through the
original picker and dashboard. Race for a shared profile. Exercise
release, transfer, attributed posts and withdrawal during discussion.
Prove stale access cannot affect the next holder. Back the real sandbox
operations with a fresh disposable loopback emulator. Restore and check
the 24,953 pinned records before use and verify them again afterwards.
Keep trial changes in sandbox overlays. No export, real identities,
external infrastructure, normal mode, provider calls or Values automation.

## Result on 2026-12-31

**The transfer and access checks passed. One availability gap remains.**
Disabling the account and advancing its permission epoch stopped access
but left the former visitor's current profile #3976 locked. After the
other visitor voluntarily released #4186, the original picker showed
#3976 disabled. The stored lease still belonged to the withdrawn
account and had time remaining. This was a permission change during
a discussion, separate from the [3P removal drill](D2-sandbox-privacy.md).

| Check | Evidence |
| --- | --- |
| Competing adoption | Both browsers selected #4186 before either request was dispatched. One worker returned 200 and the other 409. Exactly one binding and matching profile lease existed. The loser saw the conflict and had no dashboard. |
| Transfer | The first holder posted and released #4186 in the interface. Both sides of the lease disappeared. The other visitor adopted #4186 with a different lease. The original holder then adopted #3976. |
| Old access | A delayed release using the old lease returned `released: false`. Old renewal, stale post and another account's view were denied. Both valid bindings survived. The transferred lease retained its exact version. |
| Attribution and updates | Each browser observed the other visitor's message. Four public posts matched four restricted account, name, profile, lease and path receipts. Two different accounts posted as #4186 at different times. Neither private identity appeared in ordinary browser responses. |
| Withdrawal | With two watches open and an unsent draft, changing the #3976 holder's emulator grant interrupted the actual worker watch with 401. The dashboard closed. A direct post on the other worker failed, no receipt was created and the mock login was denied. The #4186 holder posted again without losing the lease. |
| Remaining lock | After that final post the #4186 holder released voluntarily. The picker and Firestore agreed that the withdrawn visitor still occupied #3976. Access stopped, but the profile could remain unavailable until the existing 30-minute lease expires. |
| History | Verified all 24,953 imported documents by typed content on restore, plus 92 roster chunks. Compared every imported path and update time before and after each completed run. Original creation and update times remained equal. |

The [lease check](../../functions/sandbox/operations.js) excludes unexpired
leases from the directory and from adoption. Changing `sandboxAccess`
alone does not delete the account binding or the profile lease. A lost
connection is different from an explicit withdrawal. Keep the existing
recovery interval for a disconnected visitor.

**Recommended Stage 3W, offline.** Test an operator withdrawal transaction
that disables the invitation, advances its epoch and releases only the
withdrawn account's matching lease. Re-read both sides and require the
same account, profile and lease ID. Refuse ambiguous cleanup, keep access
disabled and flag inconsistent records for review. Race renewal,
reassignment and repeated withdrawal. Verify immediate availability
in the picker, unchanged newer leases, unchanged audit history and
continued refusal of old sessions. No infrastructure or real users.

### Scope of the evidence

These were two simulated accounts using the original interface through
the test adapter. The driver synchronizes the mock invitation after the
emulator denies the active watch. This does not prove hosted identity
revocation or immediate notice in an idle browser. The exercise uses
ordinary participants and a new discussion. It does not repeat the
timed six-person capacity test or authorize external access.

## Method

The [restore helper](../../scripts/stage3/restore_trial.py) adds an
explicit `--transfer` mode for the disposable cohort port 18169. The
default recovery rehearsal stays on 18179. The transfer option still
requires the exact demo project and loopback target, a fresh destination,
the pinned typed archive and create-only writes with read-back. It
includes all 9,150 profiles and all historical vectors plus 92 additional
directory chunks generated from the same source.

The [browser driver](../../scripts/stage3/transfer-browser.js) builds
a fresh manifest and checks it against two installed copies of the trial
package. Both workers use the existing policy, ledger, account verifier,
lease transactions and notification code. The browser traffic remains
intercepted on the reserved test origin. Each Chrome context has its own
simulated consent, invitation, session cookie, CSRF value and driver-bound
identity. The adapter forwards authorized reader requests to the matching
loopback process. Private worker credentials stay in memory outside the
browser. No account is selected from a browser-supplied field.

The driver holds both initial adoption attempts until the visitors have
each selected #4186 in the original picker. Either account can win. Both
profiles #4186 and #3976 belong to the public for #53. An authenticated
setup command creates a new follow-up there without changing the original
discussion. All participant messages are sent through the original chat.
The driver directly checks stale requests against the workers and changes
only the disposable invitation during the withdrawal test.

## Reproduction

The current driver includes the [Stage 3W fix](D2-sandbox-explicit-withdrawal.md).
Use the merged PR204 revision only to reproduce the earlier lock.

Use Node 22, the project dependencies, Chrome and Playwright as in
[3U](D2-sandbox-interface-access.md#reproduction). Prepare two separate
[offline installations](D2-sandbox-package.md#reproduction) at the same
revision in `$one` and `$two`. Keep temporary files on A. Start an empty
single-project Firestore emulator bound to 127.0.0.1:18169 for
`demo-isr-sandbox` with `firestore.sandbox-emulator.rules`. Leave ports
15169 and 15170 free. Never point this exercise at the installed preview.

    $env:GCLOUD_PROJECT = 'demo-isr-sandbox'
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:18169'
    $archive = 'A:\ISR\mvp\dbbackup\d1-20261114-123138'
    python -B scripts/stage3/restore_trial.py restore --transfer --backup $archive
    if ($LASTEXITCODE) { throw 'Incomplete restore' }
    node scripts/stage3/transfer-browser.js $one $two
    if ($LASTEXITCODE) { throw 'Transfer rehearsal failed' }

The browser driver checks the path and version of every imported document
before and after the interaction. An independent typed comparison is
available with `restore_trial.py verify --transfer --backup $archive`.
Stop the disposable emulator without exporting. Do not promote trial data
or the fixture accounts.

## Status log

2026-12-31. PR203 merged at ed4099b. Both worker installations matched
the fresh package manifest and all declared server and asset digests.
The initial check examined the lease before release finished. Updated
the driver to wait for the release response and deletion of both records.
Reset only the test overlays between runs. Two complete runs passed,
the second adding confirmation of the outstanding lock in the picker.
All 11 focused checks passed. Windows suites passed 552 Node and 443
Python tests with seven and four skips. Workers and disposable emulator
stopped without export. No changes to the preview or normal mode, no
provider calls or infrastructure activation. Values remained disabled.
