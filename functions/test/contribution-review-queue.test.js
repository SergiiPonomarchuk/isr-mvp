"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Queue = require("../contribution-review-queue");
const Source = require("../contribution-source");
const Legacy = require("../contribution-assessment");
const Pending = require("../contribution-pending-review");
const F = require("../experiments/contribution-review-queue/example");
const { seal } = require("../experiments/contribution-source/fixtures");
const { hash } = Source;

function start(f = F.setup(), decisions = [], snapshots = []) {
  const trusted = { ...f.trusted,
    decision_hashes: [...f.trusted.decision_hashes, ...decisions.map(hash)],
    source_hashes: [...f.trusted.source_hashes, ...snapshots.map(hash)] };
  const queue = Queue.create(trusted, F.rubric);
  const head = queue.advance(f.initial);
  return { queue, head, submit: (id, ...commands) => queue.transact(F.request(head, id, ...commands)) };
}

test("independent reviews and precise evidence gate, including an assessed zero", () => {
  const result = F.run();
  assert.deepEqual(result.incomplete.coverage.pending, ["event_1"]);
  assert.deepEqual(result.incomplete.actions[1].questions.map(q => [q.key, q.unit]), [["time_hours", "hours"]]);
  assert.equal(result.refusal, "queue_incomplete");
  assert.equal(result.draft.actions[1].status, "draft");
  assert.equal(result.draft.ready, false);
  assert.deepEqual(result.open_reports.coverage.assessed, ["event_0", "event_1", "event_2"]);
  assert.equal(result.open_reports.counts.open_reports, 2);
  assert.equal(result.triaged.reports[0].status, "reviewed_no_change");
  assert.equal(result.triaged.reports[1].status, "requires_correction_decision");
  assert.equal(result.triaged.counts.escalations, 1);
  assert.deepEqual(result.open_reports.coverage, result.triaged.coverage);
  assert.equal(result.baseline.generation.diagnostics.members[2].C, 0);
  assert.equal(result.marked.generation.diagnostics.members[2].C, 1 / 800);
  assert.deepEqual(result.baseline.generation.diagnostics, result.restored.generation.diagnostics);
  assert.notEqual(result.baseline.history.digest, result.restored.history.digest);
  assert.deepEqual(result.advanced.coverage.pending, ["event_4"]);
  assert.ok(Object.isFrozen(result.baseline.generation.board.members));
});

test("request authority, revisions, atomic batches, evidence replies and exact retry", () => {
  const f = F.setup();
  const early = F.actionDecision(f.requests[1]);
  const returned = F.actionDecision(f.requests[0], "return_for_evidence");
  const { queue, head, submit } = start(f, [early, returned]);
  const forged = { ...f.reviews[0], reason: "A caller authors a different approval." };
  assert.throws(() => submit("atomic", f.requests[0], f.reviews[1]), /queue_decision_binding/);
  assert.ok(queue.view(head).actions.every(row => row.revision === null));
  assert.throws(() => submit("dup", f.requests[0], f.requests[0]), /queue_duplicate_subject/);
  const replay = F.request(head, "cards", ...f.requests);
  const receipt = queue.transact(replay);
  assert.equal(queue.transact(replay), receipt);
  assert.throws(() => submit("cards", f.requests[0]), /queue_replay_conflict/);
  assert.throws(() => submit("forged", forged), /queue_decision_pin/);
  assert.throws(() => submit("pinned_missing", early), /queue_needs_evidence/);
  assert.throws(() => submit("triage_early", f.triage[0]), /queue_report_decision_binding/);
  assert.throws(() => submit("stale", { ...f.response, prior: null }), /queue_stale_revision/);
  const badEvidence = structuredClone(f.response);
  badEvidence.responses[0].unit = "minutes";
  assert.throws(() => submit("unit", badEvidence), /queue_response_binding/);
  const rewritten = structuredClone(f.response);
  rewritten.card.evidence[1].text = "Changed prior evidence.";
  assert.throws(() => submit("rewrite", rewritten), /queue_evidence_rewrite/);
  const missingNullBasis = structuredClone(f.requests[2]);
  missingNullBasis.prior = F.revisionHash(f.requests[2]);
  missingNullBasis.card.all_null_reason = null;
  submit("null_missing", missingNullBasis);
  assert.equal(queue.view(head).actions[2].questions[0].key, "all_null_reason");
  submit("return", returned);
  assert.equal(queue.view(head).actions[0].questions[0].key, "reviewer_request");
  assert.throws(() => submit("unrevised", { ...f.reviews[0], prior_decision: hash(returned) }), /queue_decision_binding/);
  const next = queue.advance(f.addedMark);
  assert.equal(queue.transact(replay), receipt);
  assert.throws(() => queue.view(head), /queue_stale_head/);
  assert.throws(() => submit("old_head", f.response), /queue_stale_head/);
  assert.throws(() => queue.advance(f.initial), /queue_source_parent/);
  assert.equal(queue.view(next).ready, false);
});

test("a returned draft can be revised and an approved card can only receive a correction request", () => {
  const f = F.setup();
  const returned = F.actionDecision(f.requests[0], "return_for_evidence");
  const revised = structuredClone(f.requests[0]);
  revised.prior = F.revisionHash(f.requests[0]);
  revised.card.evidence.push({ evidence_id: "followup", kind: "supplied_synthetic_evidence", text: "Two doors, two copies." });
  revised.responses.push({ evidence_id: "followup", question: "reviewer_request", source: "Synthetic log",
    basis: "Count of copies.", unit: null });
  const approval = F.actionDecision(revised, "approve", hash(returned));
  const { queue, head, submit } = start(f, [returned, approval]);
  submit("card", f.requests[0]);
  submit("return", returned);
  submit("revision", revised);
  submit("approval", approval);
  const correction = structuredClone(revised);
  correction.prior = F.revisionHash(revised);
  correction.card.evidence.push({ evidence_id: "new_challenge", kind: "logged_metric", text: "Follow-up records conflicting count." });
  correction.responses = [{ evidence_id: "new_challenge", question: "correction_evidence",
    source: "Synthetic follow-up", basis: "Changed recorded observations.", unit: null }];
  submit("correction", correction);
  const summary = queue.view(head);
  assert.equal(summary.actions[0].approval.digest, hash(approval));
  assert.equal(summary.actions[0].revision.digest, F.revisionHash(revised));
  assert.equal(summary.actions[0].corrections[0].correction_for, hash(approval));
  assert.equal(summary.counts.escalations, 1);
});

test("pins, marked head chronology and cutoff availability", () => {
  const f = F.setup();
  const late = { ...f.reviews[0], reviewed_at: F.DAY(2) };
  const olderMark = structuredClone(f.addedMark);
  olderMark.source.marks[2].known_at = F.DAY(1);
  seal(olderMark.source);
  const rewritten = F.change(f.initial, 2);
  rewritten.captures[0].text += " Edited.";
  rewritten.source.events[0].content_hash = hash(rewritten.captures[0]);
  seal(rewritten.source);
  const backdated = F.change(f.initial, 2);
  F.addEvent(backdated, 4, { when: F.DAY(1) });
  const pins = f.trusted.decision_hashes.slice();
  const { queue, head, submit } = start(f, [late], [olderMark, rewritten, backdated]);
  f.trusted.decision_hashes.push(hash({ ...late, reason: "new pin" }));
  assert.notDeepEqual(f.trusted.decision_hashes, pins);
  submit("card", f.requests[0]);
  assert.throws(() => submit("untrusted", { ...late, reason: "new pin" }), /queue_decision_pin/);
  submit("late", late);
  assert.equal(queue.view(head).actions[0].status, "approval_after_cutoff");
  assert.throws(() => queue.advance(olderMark), /queue_backdated_mark/);
  assert.throws(() => queue.advance(rewritten), /queue_source_rewrite/);
  assert.throws(() => queue.advance(backdated), /queue_backdated/);
  assert.throws(() => queue.advance({ ...f.addedMark, parent: null }), /queue_source_pin/);
  assert.equal(queue.view(queue.advance(f.addedMark)).actions[0].status, "assessed");
});

function inspect(snapshot) {
  const queue = Queue.create({ source_hashes: [hash(snapshot)], rubric_hash: hash(F.rubric), decision_hashes: [] }, F.rubric);
  return queue.view(queue.advance(snapshot));
}

test("event limits, equal-count substitution, exact manifest and distinct identical text", () => {
  assert.equal(inspect(F.snapshot(1, false)).counts.required, 1);
  const eight = F.snapshot(7);
  eight.source.events.reverse();
  eight.captures.reverse();
  const view = inspect(eight);
  assert.equal(view.actions.length, 7);
  assert.equal(view.coverage.excluded.length, 1);
  assert.equal(view.actions[2].capture.text, view.actions[3].capture.text);
  assert.notEqual(view.actions[2].event.event_id, view.actions[3].event.event_id);
  F.addEvent(eight, 8, { planned: true });
  assert.throws(() => inspect(eight), /queue_limit/);
  const base = F.snapshot();
  const substituted = structuredClone(base);
  substituted.captures[1].event_id = "foreign";
  assert.throws(() => inspect(substituted), /queue_fields/);
  const sameCount = structuredClone(base);
  sameCount.source.marks[1] = structuredClone(sameCount.source.marks[0]);
  seal(sameCount.source);
  assert.throws(() => inspect(sameCount), /source_duplicate/);
  const missing = structuredClone(base);
  missing.source.marks.pop();
  seal(missing.source);
  assert.throws(() => inspect(missing), /source_incomplete/);
  const extra = structuredClone(base);
  extra.source.manifest.record_hashes["events/foreign/event"] = "a".repeat(64);
  assert.throws(() => inspect(extra), /source_fields/);
  const unsupported = structuredClone(base);
  unsupported.source.events[1].kind = "chat_msg";
  seal(unsupported.source);
  assert.throws(() => inspect(unsupported), /queue_unsupported_kind/);
  const reportLimit = structuredClone(base);
  for (let i = 2; i < 4; i++) reportLimit.reports.push({ ...reportLimit.reports[0], report_id: "extra_" + i });
  assert.equal(inspect(reportLimit).counts.open_reports, 4);
  reportLimit.reports.push({ ...reportLimit.reports[0], report_id: "extra_4" });
  assert.throws(() => inspect(reportLimit), /queue_limit/);
});

test("revision and canonical byte ceilings are exact", () => {
  const f = F.setup();
  const { submit, head, queue } = start(f);
  let command = f.requests[0];
  for (let index = 0; index < 4; index++) {
    submit("revision_" + index, command);
    const previous = command;
    command = { ...structuredClone(previous), prior: F.revisionHash(previous) };
    command.card.intended_outcome = "Revised outcome " + index;
  }
  assert.throws(() => submit("revision_4", command), /queue_limit/);
  const request = F.request(head, "limit", { kind: "revise", padding: "" });
  const padding = 1024 ** 2 - Source.canonicalBytes(request);
  request.commands[0].padding = "a".repeat(padding);
  assert.equal(Source.canonicalBytes(request), 1024 ** 2);
  assert.throws(() => queue.transact(request), /queue_id/);
  request.commands[0].padding += "a";
  assert.throws(() => queue.transact(request), /queue_limit/);
});

test("planning inspection cannot authorize old calculators or widen prior intake", () => {
  const source = F.snapshot().source;
  assert.throws(() => Source.resolve(source), /source_incomplete/);
  const plan = Source.inspectUnassessed(source);
  assert.throws(() => Source.toHistory(plan), /source_forged_token/);
  const full = F.run().baseline.source;
  assert.throws(() => Source.inspectUnassessed(full), /source_incomplete/);
  // These APIs still require their original private capabilities and fixed universe.
  assert.throws(() => Legacy.intake(plan, Array(5).fill({}), F.rubric, {}), /capture_binding/);
  assert.throws(() => Pending.intake(plan, {}, {}), /pending_import_required/);
});
