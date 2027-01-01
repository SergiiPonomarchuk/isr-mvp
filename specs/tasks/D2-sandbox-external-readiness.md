# Stage 3AA | External testing readiness and pointer navigation

## Approved plan

Follow [3Z](D2-sandbox-late-responses.md) and consolidate the
[3S gates](D2-sandbox-activation-review.md) with later evidence. Reproduce
and resolve the intermittent Discussions click after reconnection using
the original interface. Check real pointer activation, keyboard activation,
session changes and draft retention. Inspect the trial package offline.
Distinguish simulated controls from release requirements, reconcile
recorded costs and identify the next decision. Keep infrastructure,
normal mode, provider calls, live data and Values automation out of scope.

## Decision

**Keep invitations closed.** The sandbox is suitable for guided local
practice. The first missing piece for an outside visitor is an approved
private HTTPS route with a trusted sign-in service. The executable trial
still accepts only synthetic accounts. Do not deploy it, expose a local
port, enable public invocation or reuse the normal project.

The next useful deliverable is a private access design and cost comparison.
Draw the path from a browser through the identity gate to the application,
including callback, exact trusted origin and access denial. Compare a
managed private gateway with an existing organization-managed access
route if available. Show setup and recurring costs, ownership, provider
log retention and shutdown. Obtain the owner's choice before provisioning.
A hosting decision alone does not authorize a deployment or invitation.

## Pointer defect resolved in the sandbox build

In the previous bundle a focus refresh redrew the summary using
`innerHTML`. With the mouse held down on Discussions, a refresh detached
the pressed button before mouse-up. The modal stayed closed. The
[sandbox builder](../../scripts/stage2/server.js) now updates the text
of the three existing buttons. It derives the labels from the original
template, including Pending. The prototype and normal-mode files are
unchanged.

In a second trace the top document received pointer-down on the iframe,
while the child received mouse-up on the button. Chrome delivered no
click. The frame could paint before pointer routing reached its contents.
The driver now moves the pointer until the child itself reports hover
and verifies pointer-down before the forced refresh. This is an automation
readiness check. The application never synthesizes or replays a click.

The [Chrome regression](../../scripts/stage3/late-browser.js) uses
the original discussion list and composer. On the recovered tab it
presses the mouse on Discussions with one topic, triggers a focus refresh
with a second topic and waits for the original button to show two.
Releasing the mouse must open the list. The driver then opens topic 53.
There is no fallback click or keyboard retry. Other scenarios exercise
ordinary clicks and Enter separately. The Node regression checks all
three labels across redraws. This addresses the reproduced race. It
does not establish touch support on physical devices.

## Evidence and release gaps

| Area | Verified offline | Required before external use |
| --- | --- | --- |
| Package | Rebuilt trial mode for port 15169 and verified all 25 asset and 56 server file digests. The generated lock excludes the direct GenAI dependency. | Pin the installation lock, base image and final image. Review dependencies and build provenance. Retain a distinct compatible rollback image. |
| Identity and access | [3T](D2-sandbox-access-rehearsal.md) exercised 35 commands across four role combinations and preserved logout under load. [3U](D2-sandbox-interface-access.md) isolated the original opaque dashboard. | Implement a separate private service. Verify real Google assertions, recent sign-in, challenge, origin, invitation, roles, revocation and expiry. Gate private assets before serving them. Confirm denied direct access, CSRF protection, CSP and safe logs. |
| Sessions | [3W](D2-sandbox-explicit-withdrawal.md) and [3X](D2-sandbox-reinvitation.md) covered contested leases and return. [3Y](D2-sandbox-return-browser.md) kept another holder's profile locked. [3Z](D2-sandbox-late-responses.md) isolated late replies. | Review the proposed per-login cookie suffix in place of the earlier fixed name. Test concurrent real logins, cookie cleanup, dropped connections and withdrawal across different revisions. Preserve the 15-minute sign-in and renewable 30-minute adoption. A draft ends with its authorized frame. Idle screens may retain rendered information until the next detection event. |
| Participation | [3O](D2-sandbox-package.md) exercised #53 with #4186 and #3976 at 36.7826% turnout. [3R](D2-sandbox-reliability.md) ran a six-reader hour with two processes. | Repeat on the release image, two real devices and the private route. Keep 30% turnout, Join timing and frozen results. Use an independent eligible reviewer. Label simulated matching inputs. Check touch, sleep, slow links and accessibility before expanding. |
| Data and withdrawal | [3P](D2-sandbox-privacy.md) checked recovery and later edits. 3Y verified 24,953 original records and 92 roster chunks. | Restore the complete target with later journals and withdrawals on a clean copy. Check immutable history, role reset, frozen results, no resurrected sessions and repeated purge. Cover exports, provider records, backups and a distinct prior revision. |

The rebuilt manifest digest is
`ed4704157f9dec548b7b856b9845aac1bb08240c110fb919008380f284180349`.
The [candidate](../../scripts/stage3/candidate.js) pins the demo project,
loopback and emulator. Its login table is fixed at startup. The gateway,
interactive adapter, operator withdrawal helper and browser tests are
absent from the package. Invitation generation checks are present.
Neither the installed preview nor its fallback was promoted. The full
hour and full archive exercises are previous evidence, not runs on this
new digest.

## Capacity and cost limits

These are recorded [3S assumptions](D2-sandbox-activation-review.md#recalculated-operating-limits).
No current pricing, free entitlement or infrastructure was checked.

| Planning case | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| Ordinary Pacific day after reserving 200 of each operation | 39,800 | 15,800 | 15,800 |
| One measured six-reader hour | 20,829 | 2,062 | 12 |
| Remaining after one comparable hour | 18,971 | 13,738 | 15,788 |
| One base load and read-back plus four comparable hours across separate days | 108,437 | 33,369 | 48 |

Two comparable hours exceed the daily read allowance by 1,858. Plan
one supervised session per Pacific day. Separate Andim publication and
Join. A full base of 24,953 records, 92 chunks and 76 fresh rounds means
25,121 creates before journals and grants. Use at least two closed days
for loading and two for deletion. Verify every generation before making
it visible. Allow for retries, authentication, indexes, denied requests,
journals, recovery and maintenance. Reconcile the shared ledger against
actual usage, including work outside the application. Block on drift.

The historical model estimates $0.40 with modeled credits or $3.62
without them for a month with 30 active instance-hours. Neither prices
the private access path. The latter already exceeds the proposed $3
suspension point. No spending is authorized. Reprice the complete route,
monitoring, backup, egress, storage, compute and build chain before
approval. Verify storage including indexes below 0.8 GiB and projected
monthly Firestore transfer below 8 GiB. Repeated frame transfers and
long watches need actual measurements.

## Ordered gates

Keep the [3S activation checklist](D2-sandbox-activation-review.md#activation-checklist-in-order)
open. Require separate decisions at each operational boundary.

1. Review private access, cost tolerance, consent, attribution, incident
   lead, deputy, independent reviewer and retention. Resolve provider logs
   before agreeing to the proposed 30-day purge and seven further days
   for backup expiry.
2. Prepare a separately reviewed hosted build and exact project, identity,
   access, index and rollback diffs. Use a dedicated empty sandbox project
   with no normal credentials. Deny direct clients. Separate privileged
   duties. Cover collection-group expiry indexes, roster index exemptions,
   reserved logout capacity, closure and budgeted cleanup while closed.
3. Only after specific approvals, provision privately, verify denial and
   shutdown, load create-only with typed read-back, then prove recovery.
4. Obtain separate approval for the owner and one consenting adult.
   Use #53, test removal and stop on unexpected access, cost or drift.
   Only after acceptance consider up to five testers plus the owner,
   one active tab each and four supervised windows in a month. Revoke,
   reconcile and document deletion at closure.

## Reproduction and status log

Use the [3Z environment](D2-sandbox-late-responses.md#reproduction)
with Playwright and STAGE_CHROME. Run from the worktree root.

    node --test functions/test/sandbox-access-rehearsal.test.js
    if ($LASTEXITCODE) { throw 'Access tests failed' }
    foreach ($i in 1..3) {
      node scripts/stage3/late-browser.js
      if ($LASTEXITCODE) { throw "Browser run $i failed" }
    }

2026-12-31. PR208 merged at f647100. All four scenarios passed in
three consecutive Chrome runs with real pointer input on the recovered
tab, keyboard coverage, draft protection and one accepted mock send per
scenario. Windows suites passed 564 Node and 443 Python tests with seven
and four skips. Values remained disabled. No provider calls, live checks,
infrastructure activation, normal access or preview changes.
