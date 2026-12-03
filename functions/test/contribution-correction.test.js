"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Example = require("../experiments/contribution-correction/example");
const Base = require("../experiments/contribution-review-queue/example");
const { hash } = require("../contribution-source");

test("hold, release, and replacement honor the verified cutoff and preserve the earlier vote", () => {
  const result = Example.run();
  const { baseline, workflow, released, corrected, vote } = result;
  assert.equal(workflow.pending.cases[0].status, "open");
  assert.equal(workflow.scheduled.cases[0].pending_decision.kind, "hold");
  assert.equal(workflow.beforeHold.history.digest, baseline.history.digest);
  assert.equal(workflow.staged.generation.generation_hash, baseline.generation.generation_hash);
  assert.equal(workflow.held.holds[0].event_id, "event_0");
  assert.equal(workflow.refusal.message, "queue_assessment_on_hold");
  assert.equal(workflow.refusal.blockers[0].event_id, "event_0");
  assert.equal(workflow.race, "queue_stale_check");
  assert.deepEqual(workflow.independent.coverage.required, ["event_1", "event_2"]);
  assert.equal(workflow.released.cases[0].status, "resolved");
  assert.deepEqual(released.generation.diagnostics, baseline.generation.diagnostics);
  assert.equal(result.before_replacement.generation.generation_hash, released.generation.generation_hash);
  assert.equal(corrected.source.assessments.length, baseline.source.assessments.length);
  assert.deepEqual(corrected.source.events, baseline.source.events);
  assert.deepEqual(corrected.source.memberships, baseline.source.memberships);
  assert.deepEqual(corrected.source.contexts, baseline.source.contexts);
  assert.equal(corrected.generation.diagnostics.members[0].C, 0.5);
  assert.equal(corrected.generation.diagnostics.members[1].C, 0.075);
  assert.equal(corrected.source.assessments[0].known_at, Base.DAY(4));
  assert.equal(result.resolved_queue.actions[0].revisions[0].command.card.operands.result.value, 1);
  assert.equal(result.resolved_queue.actions[0].revision.command.card.operands.result.value, .5);
  assert.equal(vote.generation_hash, baseline.generation.generation_hash);
  assert.equal(vote.history_hash, baseline.history.digest);
  assert.deepEqual(vote.original, vote.after);
  assert.equal(vote.original.winner, 0);
});

test("pinned competing decisions, forged roles, replay conflicts and backdating refuse atomically", () => {
  const f = Example.setup();
  const queue = Example.start(f);
  const send = (head, id, command) => queue.correct(Example.request(head, id, command));
  const original = send(f.head1, "case", f.open);
  assert.equal(send(f.head1, "case", f.open), original);
  assert.throws(() => send(f.head1, "case", f.hold), /queue_replay_conflict/);
  assert.throws(() => send(f.head1, "second_open", { ...f.open, case_id: "different" }), /queue_correction_open/);
  assert.throws(() => send(f.head1, "backdate", f.backdated), /queue_correction_time/);
  assert.throws(() => send(f.head1, "forgery", { ...f.hold, reason: "Unpinned change." }), /queue_correction_decision_pin/);
  assert.throws(() => send(f.head1, "performer_review", { ...f.hold, reviewer: f.base.rows[0].event.actor_uid }),
    /queue_correction_decision_pin/);
  assert.equal(queue.view(f.head1).cases[0].decisions.length, 0);

  const check = queue.beginCheck(f.head1, Base.target());
  const receipt = send(f.head1, "winner", f.hold);
  assert.ok(Object.isFrozen(receipt));
  assert.throws(() => queue.finishCheck(check), /queue_stale_check/);
  assert.throws(() => queue.finishCheck({}), /queue_stale_check/);
  assert.throws(() => send(f.head1, "loser", f.rival), /queue_correction_stale_case/);
  assert.equal(queue.view(f.head1).cases[0].decisions.length, 1);
  queue.advance(f.base.addedMark);
  assert.equal(send(f.head1, "winner", f.hold), receipt);
  assert.throws(() => send(f.head1, "new_retry", f.hold), /queue_stale_head/);
});

test("a role matching the performer fails even when the exact command is pinned", () => {
  const f = Example.setup();
  f.config.reviewer = f.base.rows[0].event.actor_uid;
  const changed = { ...f.hold, reviewer: f.config.reviewer };
  f.config.decision_pins.push(hash({ head: f.head1, command: changed }));
  const queue = Example.start(f);
  queue.correct(Example.request(f.head1, "case", f.open));
  assert.throws(() => queue.correct(Example.request(f.head1, "conflict", changed)), /queue_correction_decision_pin/);
});

test("a source identity challenge preserves an existing hold and the exact event", () => {
  const f = Example.setup();
  const queue = Example.start(f);
  queue.correct(Example.request(f.head1, "case", f.open));
  queue.correct(Example.request(f.head1, "hold", f.hold));
  queue.advance(f.base.addedMark);
  queue.correct(Example.request(f.head2, "identity_evidence", f.identityEvidence));
  queue.correct(Example.request(f.head2, "source_challenge", f.identity));
  queue.advance(f.base.removedMark);
  const view = queue.view(f.head3);
  assert.equal(view.cases[0].status, "source_review");
  assert.equal(view.cases[0].resolution, null);
  assert.equal(view.holds[0].event_id, "event_0");
  assert.equal(view.actions[0].approval.digest, hash(f.base.reviews[0]));
  assert.deepEqual(view.actions[0].event, f.base.initial.source.events[0]);
  assert.throws(() => queue.preview(f.head3, Base.target()), /queue_assessment_on_hold/);
});

test("candidate evidence, insufficient inputs and a partial replacement cannot change selected history", () => {
  const f = Example.setup();
  const queue = Example.start(f);
  Example.throughRelease(f, queue);
  queue.correct(Example.request(f.head3, "next_case", f.secondOpen));
  const original = queue.preview(f.head3, Base.target());
  const changed = structuredClone(f.candidate);
  changed.revision.card.evidence.at(-1).text = "Unlinked support.";
  assert.throws(() => queue.correct(Example.request(f.head3, "foreign_evidence", changed)), /queue_correction_candidate_evidence/);
  assert.equal(queue.view(f.head3).cases[1].candidates.length, 0);
  assert.throws(() => queue.correct(Example.request(f.head3, "partial_publish", f.replace)), /queue_correction_stale_case/);
  queue.correct(Example.request(f.head3, "incomplete_candidate", f.missing));
  assert.equal(queue.view(f.head3).actions[0].corrections[0].draft.questions[0].key, "result");
  assert.throws(() => queue.correct(Example.request(f.head3, "incomplete_replace", f.incompleteReplacement)),
    /queue_correction_candidate/);
  assert.equal(queue.preview(f.head3, Base.target()).history.digest, original.history.digest);
  assert.equal(queue.view(f.head3).cases[1].decisions.length, 0);
});