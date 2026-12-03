"use strict";

const Source = require("../../contribution-source");
const Voting = require("../../contribution-voting");
const Queue = require("../../contribution-review-queue");
const { base, seal } = require("../contribution-source/fixtures");
const { fixture } = require("../contribution-voting/fixture");
const rubric = require("../../../specs/tasks/Contribution-assessment-fixtures/rubric.json");
const { hash } = Source;
const DAY = day => "2026-12-" + String(day).padStart(2, "0") + "T00:00:00.000Z";
const TEXT = [
  "I posted the agreed notice in both entrances.",
  "The date on the ground-floor notice is wrong.",
  "Thanks, I saw it."
];

function addEvent(snapshot, index, { planned = false, when, literal = TEXT[index] || TEXT[2] } = {}) {
  const source = snapshot.source;
  const eventId = "event_" + index;
  const occurredAt = when ?? "2026-10-" + String(13 + index).padStart(2, "0") + "T00:00:00.000Z";
  const capture = { event_id: eventId, task_id: "notice_task", text: literal };
  const membership = source.memberships[0];
  const event = { event_id: eventId, action_id: "action_" + index, issue_id: membership.issue_id,
    actor_uid: membership.member_ids[index % 4], kind: !index || planned ? "task" : "task_msg",
    occurred_at: occurredAt, completed_at: !index && !planned ? occurredAt : null,
    ordinal: planned ? null : source.events.filter(row => row.ordinal !== null).length + 1,
    known_at: occurredAt, membership_id: membership.membership_id, membership_hash: hash(membership),
    content_hash: hash(capture) };
  snapshot.captures.push(capture);
  source.events.push(event);
  if (!planned) source.marks.push({ mark_id: "mark_" + index, issue_id: event.issue_id, event_id: eventId,
    event_hash: hash(event), membership_id: membership.membership_id, membership_hash: hash(membership),
    known_at: occurredAt, entries: [] });
  seal(source);
}

function snapshot(count = 3, planned = true) {
  const source = base();
  source.manifest.source_id = "notice_review_controls";
  source.manifest.cutoff = DAY(1);
  source.manifest.coverage.assessments = false;
  source.assessments = [];
  source.events = [];
  source.marks = [];
  const result = { version: Queue.VERSION, parent: null, source, captures: [], reports: [] };
  for (let index = 0; index < count; index++) addEvent(result, index);
  if (planned) addEvent(result, count, { planned: true, literal: "Prepare next month's notice." });
  if (count === 3) {
    result.reports.push({ report_id: "observed_north", event_id: "event_0", actor_uid: source.manifest.actor_ids[3],
      known_at: DAY(1), text: "I saw a notice at the north entrance." },
    { report_id: "challenge_south", event_id: "event_0", actor_uid: source.manifest.actor_ids[3],
      known_at: DAY(1), text: "The south entrance board was empty when I checked after the claimed posting." });
  }
  return result;
}

function change(previous, day) {
  const next = structuredClone(previous);
  next.parent = hash(previous);
  next.source.manifest.cutoff = DAY(day);
  next.source.manifest.source_revision = "revision_" + day;
  return next;
}

function target() {
  const current = fixture();
  return { version: Voting.VERSION, public_id: "notice_followup", activation: current.activation,
    weights: current.weights, members: current.profiles };
}

function card(row, index) {
  const possibleEffect = index !== 2;
  const operand = (value, unit) => ({
    value, unit, evidence_refs: ["log"], reason: "Declared synthetic fixture measure."
  });
  const time = index === 0 ? 1 : index === 1 ? null : 1 / 60;
  const domains = Array.from({ length: 10 }, () => ({
    state: "not_engaged", score: null, confidence: 80, grounding: 0, reason: "No engagement in this fixture.",
    evidence_refs: ["literal"], items: null
  }));
  if (possibleEffect) {
    domains[0] = { state: "supported_effect", score: 20, confidence: 80, grounding: 20,
      reason: "The constructed notice activity provides usable local information.",
      evidence_refs: ["log"], items: [{ score: 20, reason: "Support for access to the notice.",
        evidence_refs: ["log"] }, ...Array(17).fill(null)] };
  }
  return { version: "queue-assessment-1", card_id: row.event.event_id, binding: row.binding, rubric_hash: hash(rubric),
    taxonomy_version: "1.0", evidence: [
      { evidence_id: "literal", kind: "captured_text", text: row.capture.text },
      { evidence_id: "log", kind: "supplied_synthetic_evidence", text: index === 0
        ? "Synthetic log records one hour and two posted notices."
        : index === 1 ? "Synthetic log confirms the printed date was checked. No duration was logged."
          : "Synthetic control gives one minute for acknowledgement without value effects." }
    ], intended_outcome: index === 0 ? "Post the notice at both entrances." : index === 1
      ? "Identify the printed date error." : "Acknowledge receipt of the notice.",
    outcome_evidence_refs: ["log"],
    all_null_reason: possibleEffect ? null : "A simple acknowledgement supplies no value effect in this fixture.",
    operands: { time_hours: operand(time, "hours"), experience_normal: operand(1, rubric.experience_unit),
      experience_person: operand(1, rubric.experience_unit), experience_min: operand(1, rubric.experience_unit),
      result: operand(1, "intended_outcome_ratio") }, domains };
}

function revision(card, prior = null, responses = []) {
  return { kind: "revise", event_id: card.binding.event_id, prior, card, responses };
}

function revisionHash(command, correction_for = null) {
  return hash({ command, correction_for });
}

function actionDecision(command, disposition = "approve", priorDecision = null) {
  return { kind: "action_decision", event_id: command.event_id, revision: revisionHash(command),
    prior_decision: priorDecision, binding_hash: hash(command.card.binding), reviewer: Queue.REVIEWER,
    reviewed_at: DAY(1), disposition, reason: disposition === "approve"
      ? "Reviewed exact constructed evidence and judgments." : "Please explain the first value judgment." };
}

function reportDecision(report, task, approval, disposition) {
  return { kind: "report_decision", report_id: report.report_id, report_hash: hash(report),
    target_event_hash: hash(task.event), target_approval: hash(approval), reviewer: Queue.REVIEWER, reviewed_at: DAY(1),
    disposition, reason: disposition === "reviewed_no_change" ? "One observation adds no accepted change."
      : "This conflicts with the approved claim about both entrances and needs a correction decision." };
}

function request(head, operation_id, ...commands) {
  return { version: Queue.VERSION, operation_id, head, commands };
}

function setup() {
  const initial = snapshot();
  const addedMark = change(initial, 2);
  const row = addedMark.source.marks[2];
  row.entries = [{ uid: initial.source.manifest.actor_ids[3], tag: "good" }];
  row.mark_id = "mark_ack_good";
  row.known_at = DAY(2);
  seal(addedMark.source);
  const removedMark = change(addedMark, 3);
  Object.assign(removedMark.source.marks[2], { mark_id: "mark_ack_removed", known_at: DAY(3), entries: [] });
  seal(removedMark.source);
  const newAction = change(removedMark, 4);
  addEvent(newAction, 4, { when: DAY(4), literal: "The corrected notice is visible." });

  // Fixture authority is authored before requests are submitted. The queue accepts only
  // these exact decisions. It has no request-level API to introduce or mint a pin.
  const source_hashes = [initial, addedMark, removedMark, newAction].map(hash);
  const sourceOnly = Queue.create({ source_hashes, rubric_hash: hash(rubric), decision_hashes: [] }, rubric);
  const rows = sourceOnly.view(sourceOnly.advance(initial)).actions;
  const requests = rows.map((row, index) => revision(card(row, index)));
  const amended = structuredClone(requests[1].card);
  amended.evidence.push({ evidence_id: "duration", kind: "reviewed_estimate", text: "Fixture observer estimates 15 minutes." });
  amended.operands.time_hours = { value: 0.25, unit: "hours", evidence_refs: ["duration"], reason: "15 minutes divided by 60." };
  const response = revision(amended, revisionHash(requests[1]), [
    { evidence_id: "duration", question: "time_hours", source: "Synthetic observer", basis: "Explicit elapsed-time estimate.", unit: "hours" }
  ]);
  const reviews = [actionDecision(requests[0]), actionDecision(response), actionDecision(requests[2])];
  const triage = initial.reports.map((report, index) => reportDecision(report, rows[0], reviews[0],
    index === 0 ? "reviewed_no_change" : "requires_correction_decision"));
  const decision_hashes = [...reviews, ...triage].map(hash);
  return { initial, addedMark, removedMark, newAction, rows, requests, response, reviews, triage,
    trusted: { source_hashes, rubric_hash: hash(rubric), decision_hashes } };
}

function run() {
  const f = setup();
  const queue = Queue.create(f.trusted, rubric);
  const head = queue.advance(f.initial);
  queue.transact(request(head, "initial_cards", ...[...f.requests].reverse()));
  queue.transact(request(head, "independent_reviews", f.reviews[2], f.reviews[0]));
  const incomplete = queue.view(head);
  let refusal;
  try { queue.preview(head, target()); } catch (error) { refusal = error.message; }
  queue.transact(request(head, "duration_response", f.response));
  const draft = queue.view(head);
  queue.transact(request(head, "review_duration", f.reviews[1]));
  const openReports = queue.view(head);
  const baseline = queue.preview(head, target());
  queue.transact(request(head, "report_triage", ...f.triage));
  const triaged = queue.view(head);
  const marked = queue.preview(queue.advance(f.addedMark), target());
  const restored = queue.preview(queue.advance(f.removedMark), target());
  const advanced = queue.view(queue.advance(f.newAction));
  return { version: Queue.VERSION, incomplete, refusal, draft, open_reports: openReports, triaged,
    baseline, marked, restored, advanced, source: f.initial, rubric };
}

if (require.main === module) process.stdout.write(JSON.stringify(run()) + "\n");
module.exports = { DAY, rubric, addEvent, snapshot, change, card, revision, revisionHash, actionDecision,
  reportDecision, request, target, setup, run };
