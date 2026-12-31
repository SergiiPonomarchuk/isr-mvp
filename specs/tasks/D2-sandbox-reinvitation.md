# Stage 3X | Re-invitation and fresh authentication

## Approved plan

Follow the [3W return check](D2-sandbox-explicit-withdrawal.md#reproduction-and-remaining-limits).
Exercise two packaged workers with a small, synthetic, disposable
emulator fixture. Withdraw and re-invite the same account. Check active
and unused older credentials, previously issued views, new authentication,
role reset and profile ownership. Resolve any session reuse defect offline.
Check that retrying the operator action does not invalidate a new login.
Keep control of invitations outside participant commands. No real login,
external service, invitations to people, normal-mode or preview access,
infrastructure changes, provider calls or Values automation.

## Finding and decision

On the earlier trial package, disabling a grant correctly stopped both
workers from accepting the old view. After simply re-enabling the same
account at a higher epoch, each worker issued views to both an already
used login and an unused pre-withdrawal login. All four attempts succeeded.
The verifier had been supplying the current grant generation to an older
proof of identity.

Require a new sign-in for a returning visitor. The trial verifier binds
each simulated login to its original invitation generation and sign-in
time. Untagged fixtures belong to the first invitation only. For a return,
the account resolver requires an exact generation match, a resolved
withdrawal and authentication strictly after the grant commit, no later
than the current time. A missing or malformed boundary fails closed.
A page refresh, a newly issued view or a token refresh alone cannot
establish a new sign-in. Browser input never sets these claims.

The operator calls `reinviteAccess(db, uid, withdrawnEpoch)` on the
isolated emulator. In one transaction it checks the disabled grant,
matching withdrawal marked released or unbound, absence of an adoption
and absence of any lease still held by the visitor. A review case stays
closed. Success advances the epoch once, records the server timestamp
and clears owner and reviewer privileges. The caller must retain the
original expected epoch for retries. This operation makes no changes to
history or profiles and adds no participant command.

## Offline result

Two separate trial installations had the same manifest digest
`9d5bb8dc3ca8e03220227436f12314c31f364c7b5f5bfc8a6a4166648d1ce239`.
One synthetic account initially held both privileged roles. One example
profile sufficed to test the full lease lifecycle. This was a focused
worker API test without the imported archive or browser.

| Check | Observed |
| --- | --- |
| Withdraw with two existing views | Both workers refused both views and both older logins. The matching binding and lease disappeared. |
| Two concurrent re-invitations | One commit at epoch 3 and one stale result. Both workers still refused all four old login attempts before restart. |
| Reload the synthetic verifier | Both workers refused the two original logins, an early login with the correct generation and a later login with the wrong generation. Denials created no sessions or views. |
| Fresh login on each worker | Two new views worked across workers. Mixed old and new credentials and views failed. No adoption carried over. Owner and reviewer commands returned 403. |
| Adopt the same profile again | The new lease survived repeated operator calls and old renewal and release attempts. The source profile version stayed unchanged. |
| Release and sign out | One sign-out invalidated both views on both workers. All checks finished before the original login expired. |

## Reproduction and remaining limits

Use Node 22 with the project dependencies and two distinct
[trial installations](D2-sandbox-package.md#reproduction) from this
revision. Start an empty single-project Firestore emulator with
`firestore.sandbox-emulator.rules` on loopback only. Leave worker ports
15169 and 15170 free and use temporary storage on drive A.

    $env:GCLOUD_PROJECT = 'demo-isr-sandbox'
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:18169'
    node --test functions/test/sandbox-withdraw-access.test.js
    if ($LASTEXITCODE) { throw 'Regression suite failed' }
    node scripts/stage3/reinvitation-check.js $one $two
    if ($LASTEXITCODE) { throw 'Re-invitation rehearsal failed' }

Stop the emulator without export. The test uses a fixed set of
synthetic login records per process. Both workers restart to load the
additional records. The original records stay available throughout the
second run so their rejection is meaningful. The earlier package must
stay out of any returning-visitor deployment. Next exercise the original
browser interface through a return, including a stale tab and a different
holder of the old profile. Real identity verification, session issuance
and the [external approvals](D2-sandbox-activation-review.md#activation-checklist-in-order)
remain open.

## Status log

2026-12-31. PR205 merged at 0adc204. The Windows suites passed 561 Node
and 443 Python tests with seven and four skips. Both trial workers and
the disposable emulator stopped without export. Values automation
remained disabled. No provider calls, deployment, persistent preview
changes or normal-mode access.
