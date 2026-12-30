# Stage 3P | Withdrawal and recovery rehearsal

## Approved plan

Continue [3N](D2-sandbox-readiness.md#recommended-order) and the
[operator procedure](D2-sandbox-trial-controls.md#window-incident-and-recovery-drills)
after [3O](D2-sandbox-package.md). Use an isolated synthetic source and
a separate closed recovery emulator. Restore and verify the pinned 24,953
immutable documents and all 76 round origins. Test a renamed participant,
a namesake, dependent replies, a frozen vote and a later profile edit.
Reject incomplete later records. Apply withdrawal by account identity on
both copies, compare them, repeat without changes and check access,
private receipts, participant and moderator views. No external services,
production tools, rule changes, persistent preview or Values automation.

## What is being tested

This is a closed rehearsal on fabricated trial activity. It does not
enable a visitor command, change the moderator UI, connect to cloud services,
or give an operator a general-purpose deletion utility. Never apply the
fixture's withdrawal rules to a live account. These paths are excluded
from the [3O package](D2-sandbox-package.md).

The [restore helper](../../scripts/stage3/restore_trial.py) verifies the
existing sanitized projection against its pinned manifest before writing.
It requires the demo project and a **fresh empty loopback emulator on
18179**. It uses typed, create-only writes with an independent field
digest read-back per record. A temporary spool holds only the sanitized
projection. The original backup stays read-only.

The [exercise](../../scripts/stage3/privacy-check.js) uses that restored
history for the round origins and copies a small #53 fixture to a second,
empty emulator on 18169. The two processes have separate clients. There
is no network-facing app, Auth provider, login endpoint, grant writer
service or connection to the workstation previews. The source creates
synthetic overlays via the sandbox command handlers. A separate synthetic
public supplies a real Contribution snapshot. The trial backup, later
changes and independently captured final source state stay in memory.
The recovery copy receives only the reconciled and cleaned state.

## Two recovery hazards

1. A later holder's successful Values edit has a private `previous`
   field. Deleting the earlier author's audit row alone leaves their text
   in that field. A moderator can then restore the withdrawn text by undoing
   the later edit. Check the chain by target, group, revision and exact
   before-image. Detach only the proven withdrawn predecessor. Exercise
   Undo on the disposable source after preserving the comparison copy.
   Do not undo the later edit in recovery.
2. The [profile reader](../../scripts/stage2/profile.js) ties an overlay
   to the imported document's Firestore update time. A create-only restore
   changes that timestamp. An unchanged overlay can therefore disappear
   as stale. Compare the exact imported profile across copies first. Only
   rebind the matching overlay and receipt for #4186 from the verified
   old source version to the new one. Refuse an unknown source version.

## Recovery gates

* **Close first.** No candidate service or runtime credentials. Compare
  all baseline paths and Firestore update times before and after the drill.
  Validate membership weights against discussions and voting issues. Restore
  one exercised round and create the other 75 empty overlays from their
  original options and weights. Historical voting records are never updated.
* **Reconcile before writing.** The checkpoint precedes the later holder's
  save. Compare it plus the change journal to a separately captured known
  good source. Withhold one later receipt while retaining the visible edit.
  Require refusal and zero restored overlay documents. The loss window is
  from checkpoint to the unverified save. A real missing record requires
  trusted later evidence and operator resolution. Do not infer a receipt.
  Restore it in the fixture and replay twice with identical final state.
* **Apply withdrawal by account.** The [closed-copy planner](../../scripts/stage3/withdrawal.js)
  compares account UID across both labels. A namesake keeps their own
  actions. Preserve reply links and replace withdrawn parent text. Remove
  the withdrawn reaction, the only proposal in a chat without votes or support,
  its steps, and the affected private receipts. Remove the review from
  future history and redact prose in the published snapshot. Compare the
  full numeric action generated from it before and after. Keep the synthetic
  ballots, original public weights, counted turnout, winner and revision
  unchanged. Refuse active voting decisions and unsupported dependencies.
* **Invalidate sessions.** Do not restore policies, leases, adoptions, old
  views, pending confirmations or topic grants. Keep only inactive session
  markers. Reject reuse even with a future expiry. No new trial ledger is
  provisioned. Temporary operator probes use the handlers directly and
  release their leases. Compare the final stored state with the planned
  state after the probes. No change to the trial service or its target.
* **Verify independently.** Compare the source after withdrawal with the
  recovery plan after version reconciliation. Use create preconditions or
  last-update preconditions on the bounded changed documents. Require the
  repeated purge to plan zero writes. Check the participant dashboard,
  discussion and To Do board, private UID lookup, namesake and restricted
  export. Scan the fixture's surviving documents for withdrawal markers.
  Never restore a missing application edit by writing into the seed.

## Proposed operator cleanup schedule

Run a supervised expiry sweep at window close and before the next opening,
with an additional check within 24 hours of expiry on idle days. No
scheduler was installed. Use the [existing bounded worker cleanup](D2-sandbox-session-cost.md#expiry-rehearsal)
with private operator access and available budget. Closed admission can
block that routine. Do not reopen traffic to run it. Check independent
remaining counts for each collection group. An empty page alone cannot
prove that unrelated rows have not displaced eligible children. Stop on
unexpected paths, drift or missing quota. Keep inactive markers until the
identity reuse bound is proved.

## Limits

This exercise has known fixture paths and a trusted in-memory later-state
witness. It does not discover arbitrary copies, repair a missing journal,
or implement real participant removal across Auth, provider logs, old
physical backups, downloaded exports, other devices or external storage.
The pinned backup contains the synthetic baseline only. The older trial
checkpoint still contains the original trial text until disposal. Never
expose it. A real restore would need a separately retained removal register,
a complete dependency inventory, a protected change history, validated
retention and consent decisions and fresh private access checks. Free-form
quotations by others and unresolved dependencies need manual adjudication.
Frozen numeric results remain attributable to synthetic profiles. Do not
claim anonymization of arbitrary data or publish a restored service.

## Reproduction

Use two fresh, single-project Firestore emulators with the sandbox deny
rules bound only to loopback on 18179 and 18169. Leave the existing
previews and databases alone. Use the worktree dependencies on NODE_PATH
and a temporary directory on A. The parent sets the child to 18169.
Start both emulators empty for every complete run.

    $env:GCLOUD_PROJECT = 'demo-isr-sandbox'
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:18179'
    $archive = 'A:\ISR\mvp\dbbackup\d1-20261114-123138'
    python -B scripts/stage3/restore_trial.py restore --backup $archive
    if ($LASTEXITCODE) { throw 'Stop. Incomplete recovery.' }
    node scripts/stage3/privacy-check.js

For an additional full typed comparison, use the read-only `verify`
action in the same environment. Stop both disposable instances after
verification. Do not export them.


## Status log

2026-12-30. PR197 merged at 862fdc3. Two disposable loopback emulators
completed the exercise. Both stopped without exports.

| Check | Observed |
| --- | --- |
| Imported history | All 24,953 typed documents matched the pin. Paths and versions stayed unchanged. All 194 public maps, 3,295 membership scores and 76 voting origins agreed. |
| Later edit | A second submission of the same save on #4186 produced just one receipt. Omitting it blocked recovery before any overlay write. Replaying the complete journal twice produced the same state. |
| Withdrawal | 24 source documents changed. The restored copy received 93 clean documents including 8 retained activity receipts. A second withdrawal planned zero writes on each copy. |
| Visibility | The namesake kept their reply, task comment and later Values edit. Neither private lookup nor undo brought back the withdrawn content. The restricted export passed redaction checks. |
| Frozen decisions | Round #53 retained two counted ballots, 36.78% of the public weight, first option winning, unchanged scores, revision and exact result. Published Contribution inputs matched after text removal. |
| Expiry | 13 expired session trees yielded 48, then 4, then 0 removals. Inactive and signed-out markers denied further access. |

Windows passed 535 Node tests and 443 Python tests with seven and four
skips respectively. No provider requests or infrastructure changes. The
persistent preview and fallback remained separate. The Windows Values
task remained disabled. Next is the offline capacity and participant
rehearsal in [3N](D2-sandbox-readiness.md#recommended-order).
