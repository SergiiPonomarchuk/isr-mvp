# PD-10: automatic work closure with continuing feedback

2026-12-02. Author decisions after PR77 merged:

> automatic closure when all tasks are complete

> But after the task is complete members should have an opportunity to add comments and reacts marks.

## Decided behavior

An issue closes automatically when all its tasks are complete. No separate closure confirmation/support vote is required; the previously suggested30% closure vote is superseded. Existing Start/Finish Voting rules are unrelated and remain unchanged.

Completion of a task does not end member feedback on that task. Comments and reaction marks remain available after individual completion and after the last completion automatically closes the issue. Do not automatically archive/hide the issue or make feedback unavailable as a consequence of work closure. No feedback timeout or additional closure vote was requested.

Closure of implementation and availability of feedback are separate states. Preserve earlier source snapshots and frozen voting history under existing accepted policies; ongoing feedback must not rewrite those records. The assistant's initial suggestion to seal all action history permanently at the final completion is superseded by this clarification.

## Implementation scope still to review

[Capture specification](../tasks/Contribution-capture-plan.md) proposes server-side atomic closure, continued read/write feedback, append-only mark revisions and explicit source epochs, including task-tree/empty/cancelled edge behavior and an isolated bounded emulator rehearsal. Those technical/refinement choices are proposed by that spec, not additional words attributed to the author. It does not implement live capture, authenticate users or authorize deployments.

No change to Contribution arithmetic, signed ISR/voting power, source resolver versions or Values1.0 is decided here. Source assessment/correction, ownership/security, reopening and cancellation need their own explicit scope. docs/ remains unchanged.
