# Stage 3W | Release the profile on explicit withdrawal

## Approved plan

Resolve the [3V lock](D2-sandbox-transfer.md) with an offline operator
transaction. Disable the invitation, advance its epoch once and release
only a matching account binding and profile lease. Preserve newer claims,
deny stale sessions, and require review on inconsistent records. Keep
the 30-minute recovery behavior on ordinary disconnect. Test concurrent
renewal, reassignment and repeated withdrawal. Repeat the two-visitor
browser exercise against the disposable emulator with original history
and audit evidence intact. No public command, external service, provider
calls, normal mode, persistent preview or Values automation changes.

## Withdrawal behavior

Use [withdrawAccess](../../scripts/stage3/withdraw-access.js) from the
trusted offline operator process. It accepts the demo account UID and
the invitation epoch the operator intends to withdraw. It is restricted
to the disposable `demo-isr-sandbox` default database on loopback 18169.
It is outside the package and the participant command list. A browser
cannot supply a document reference, a profile to unlock or a grant.

A Firestore transaction reads the grant and the account's adoption.
For a valid profile ID it reads that profile's lease. The account
key, profile key, owner, lease UUID and expiry must agree. On a match
the transaction deletes the adoption and lease, disables access and
invitation, increments the epoch once and records the outcome on the
grant. A conflict retries the reads against the new state. No post,
receipt, vote, task, Contribution record or historical document changes
as part of withdrawal.

| Outcome | Meaning and operator action |
| --- | --- |
| `released` | The matching pair was removed. The next directory request can list the profile immediately if nobody has taken it. |
| `unbound` | No adoption and no lease owned by the account. Disable access without deleting records. |
| `review` | Invalid, incomplete or mismatched pair, including an orphaned lease. Disable access, keep the conflicting records intact and investigate ownership. |
| `stale` | A different invitation generation exists. No change. Confirm the intended invitation separately. |
| `missing` | No grant exists. No change. Check the account reference before taking further action. |

A duplicate of a completed request returns the recorded outcome with
`changed: false`. It does not revisit the old profile. Reuse the same
expected epoch after an uncertain response. Do not automatically advance
the request to a later invitation. If an operator transaction fails,
check its result before assuming access stopped.

With a matched pair the operation uses three point reads, one grant
update and two deletes per successful attempt. An unbound check uses
a one-result ownership query in place of the lease read. A completed
replay reads just the grant. These are offline administrative operations
outside the participant ledger. Allow separately for retries, listeners
and validation in any future hosted estimate.

Ordinary disconnect keeps the renewable 30-minute lease. A permission
change or sign-out has its own existing behavior. Explicit withdrawal
does not purge content. See the separate [3P privacy drill](D2-sandbox-privacy.md).
Direct changes to an invitation alone still do not perform cleanup.

## Result on 2026-12-31

**The lock observed in 3V is resolved for explicit withdrawal.**
After withdrawal, #3976 was available on the next picker load.
The second visitor adopted it through the original interface. No wait
for lease expiry or manual database edit was needed.

| Exercise | Observed result |
| --- | --- |
| Original transfer | Two independent contexts competed for #4186. One succeeded and one got 409. Voluntary release and transfer succeeded. Stale release, renewal, post and foreign view failed to change either holder's valid state. |
| Active discussion | Withdrawal removed both #3976 records atomically. The worker interrupted the outstanding watch with 401, the discussion closed and an old-session post on the other worker failed. Repeat simulated login was denied. The holder of #4186 continued posting. |
| Availability | After voluntarily releasing #4186 the other visitor selected and adopted #3976. Replaying the original withdrawal left the new lease version unchanged. |
| Disconnect | Closing the new holder's browser context preserved the lease and deadline. The other worker recovered it. Another account could not take it. A valid renewal extended it. |
| Contention | Sent a renewal, another claim and two withdrawals concurrently. In this run the renewal succeeded and the initial claim returned 409. Exactly one withdrawal changed the policy. The next claim succeeded. No old binding remained. |
| Repeated withdrawal | Replays for both former holders left their disabled grants at epoch 2, with unchanged update times. Old renewal and release returned 401. The new holder kept both records unchanged. |
| Mismatched ownership | A synthetic stale binding pointed at the successor's profile. The obsolete request did nothing. The current request disabled the stale grant and recorded `review` while preserving the conflicting records and the new holder. |
| History | The typed restore verified 24,953 imported records plus 92 roster chunks. All original paths and versions matched after testing. All four posts had correct restricted receipts. All four activity records already present at withdrawal, including the setup action, retained their versions. |

The [browser exercise](../../scripts/stage3/transfer-browser.js) uses two
Chrome contexts and two independently installed workers. A third simulated
account makes the competing claim directly through the worker API. A
separate inconsistent record exercises the review path. Neither probe
is an additional browser participant. The race permits both valid
serialization orders. The observed order above is one run. The
[focused tests](../../functions/test/sandbox-withdraw-access.test.js)
also force transaction retries against a renewed pair, a later holder
and a reissued invitation.

## Reproduction and remaining limits

Follow the [3V setup](D2-sandbox-transfer.md#reproduction) with an
empty disposable emulator and the current driver. For the focused
regressions run the following from the worktree root.

    node --test functions/test/sandbox-withdraw-access.test.js functions/test/sandbox-access-rehearsal.test.js

The worker checks the invitation on every request and inside operations.
This exercise covers denial during withdrawal. Before enabling any
returning visitor, test re-invitation with a fresh identity session,
including attempts to identify again from both old workers with an
unexpired old credential. The existing trial uses synthetic credentials.
The [external approvals](D2-sandbox-activation-review.md#activation-checklist-in-order)
remain open.

## Status log

2026-12-31. PR204 merged at 8e86d87. All 17 focused tests passed.
The Windows suites passed 558 Node and 443 Python tests with seven
and four skips. Completed the disposable browser and transaction
rehearsal. Workers and emulator stopped without export. Values automation
remained disabled. No provider calls, infrastructure changes, persistent
preview changes or normal-mode access.
