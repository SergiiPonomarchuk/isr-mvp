"use strict";

const Queue = require("../../contribution-review-queue");
const Correction = require("../../contribution-correction");
const Voting = require("../../contribution-voting");
const { hash } = require("../../contribution-source");
const Base = require("../contribution-review-queue/example");

const REVIEWER = "independent_fixture_reviewer";
const { DAY } = Base;

function request(head, operation_id, command) {
  return { version: Correction.VERSION, operation_id, head, command };
}

function header(kind, caseRecord) {
  return { kind, case_id: caseRecord.case_id, event_id: caseRecord.event_id,
    case_revision: kind === "open" ? null : hash(caseRecord), approval: caseRecord.approval };
}

function decision(kind, item, { day, evidenceIds, reason, fields = [], needed = null, candidate = null }) {
  return { ...header(kind, item), reviewer: REVIEWER, reviewed_at: DAY(day), published_at: DAY(day + 1),
    reason, evidence_ids: evidenceIds, disputed_fields: fields, needed_evidence: needed, candidate };
}

function setup() {
  const base = Base.setup();
  const day4 = Base.change(base.removedMark, 4);
  const head1 = hash(base.initial);
  const head2 = hash(base.addedMark);
  const head3 = hash(base.removedMark);
  const approval = hash(base.reviews[0]);
  const first = { case_id: "first_dispute", event_id: "event_0", approval, evidence: [], candidates: [], decisions: [] };
  const report = base.initial.reports[1];
  const open = { ...header("open", first), evidence: { evidence_id: "empty_board", actor_uid: report.actor_uid,
    known_at: report.known_at, kind: "supplied_synthetic_evidence", text: report.text,
    basis: "Member observation with unresolved timing.", report_id: report.report_id, report_hash: hash(report) } };
  first.evidence.push(open.evidence);
  const hold = decision("hold", first, { day: 1, evidenceIds: ["empty_board"], reason: "The reported empty board conflicts with the outcome.",
    fields: ["result"], needed: "Time of observation and evidence of the agreed posting window." });
  const rival = decision("keep", first, { day: 1, evidenceIds: ["empty_board"], reason: "Competing synthetic decision for the same revision." });
  first.decisions.push(hold);
  const backdated = { ...hold, published_at: DAY(1) };
  const identityEvidence = { ...header("evidence", first), evidence: { evidence_id: "identity_conflict",
    actor_uid: report.actor_uid, known_at: DAY(2), kind: "supplied_synthetic_evidence",
    text: "The only photographed notice is from a different building and does not identify this posting event.",
    basis: "Constructed conflicting evidence about event identity.", report_id: null, report_hash: null } };
  const identityCase = { ...first, evidence: [...first.evidence, identityEvidence.evidence] };
  const identity = decision("source_review", identityCase, { day: 2, evidenceIds: ["identity_conflict"],
    reason: "The supplied record challenges which posting event was captured.", fields: ["event_identity"] });
  const response = { ...header("evidence", first), evidence: { evidence_id: "outside_window",
    actor_uid: base.rows[0].event.actor_uid, known_at: DAY(2), kind: "supplied_synthetic_evidence",
    text: "The first observation was made after the board had been cleared.",
    basis: "The performer supplied the window and the member confirmed the later observation.",
    report_id: null, report_hash: null } };
  first.evidence.push(response.evidence);
  const keep = decision("keep", first, { day: 2, evidenceIds: ["empty_board", "outside_window"],
    reason: "The late observation alone fails to establish an error." });

  const second = { ...first, case_id: "second_dispute", evidence: [], candidates: [], decisions: [] };
  const secondOpen = { ...header("open", second), evidence: { evidence_id: "posting_log",
    actor_uid: report.actor_uid, known_at: DAY(3), kind: "logged_metric",
    text: "The posting log records a north-side copy and no south-side copy throughout the agreed window.",
    basis: "A contemporaneous constructed posting log for both entrances.", report_id: null, report_hash: null } };
  second.evidence.push(secondOpen.evidence);
  const revisedCard = structuredClone(base.requests[0].card);
  revisedCard.evidence.push({ evidence_id: "posting_log", kind: secondOpen.evidence.kind, text: secondOpen.evidence.text });
  revisedCard.operands.result = { value: 0.5, unit: "intended_outcome_ratio", evidence_refs: ["posting_log"],
    reason: "One of two equally weighted postings was completed within the agreed window." };
  revisedCard.domains[0].reason = "The posted copy still provides the same kind of information. Result captures the missing copy.";
  revisedCard.domains[0].evidence_refs = ["posting_log"];
  const revision = Base.revision(revisedCard, Base.revisionHash(base.requests[0]), [{ evidence_id: "posting_log",
    question: "correction_evidence", source: "Independent posting log", basis: secondOpen.evidence.basis, unit: null }]);
  const candidate = { ...header("candidate", second), revision };
  const missing = structuredClone(candidate);
  missing.revision.card.operands.result.value = null;
  const incompleteCase = structuredClone(second);
  incompleteCase.candidates.push({ digest: Base.revisionHash(missing.revision, approval), prepared_at: DAY(3) });
  const incompleteReplacement = decision("replace", incompleteCase, { day: 3, evidenceIds: ["posting_log"],
    reason: "Constructed incomplete candidate must be refused.", candidate: incompleteCase.candidates[0].digest });
  const digest = Base.revisionHash(revision, approval);
  second.candidates.push({ digest, prepared_at: DAY(3) });
  const replace = decision("replace", second, { day: 3, evidenceIds: ["posting_log"],
    reason: "Verified synthetic evidence supports half of the original target.", fields: ["result"], candidate: digest });

  const pin = (head, command) => hash({ head, command });
  const config = { reviewer: REVIEWER, submission_pins: [
    pin(head1, open), pin(head2, response), pin(head2, identityEvidence), pin(head3, secondOpen)
  ], decision_pins: [
    pin(head1, hold), pin(head1, rival), pin(head1, backdated), pin(head2, identity), pin(head2, keep),
    pin(head3, incompleteReplacement), pin(head3, replace)
  ] };
  return { base, day4, head1, head2, head3, config, open, hold, rival, backdated, identity, identityEvidence, response, keep,
    secondOpen, candidate, missing, incompleteReplacement, replace };
}

function start(f = setup()) {
  const trusted = { ...f.base.trusted, source_hashes: [...f.base.trusted.source_hashes, hash(f.day4)] };
  const queue = Queue.create(trusted, Base.rubric, f.config);
  const head = queue.advance(f.base.initial);
  queue.transact(Base.request(head, "cards", ...f.base.requests));
  queue.transact(Base.request(head, "duration", f.base.response));
  queue.transact(Base.request(head, "approvals", ...f.base.reviews));
  return queue;
}

function throughRelease(f, queue) {
  const submitted = queue.correct(request(f.head1, "first_case", f.open));
  const pending = queue.view(f.head1);
  const beforeHold = queue.preview(f.head1, Base.target());
  queue.correct(request(f.head1, "hold", f.hold));
  const scheduled = queue.view(f.head1);
  const staged = queue.preview(f.head1, Base.target());
  const inFlight = queue.beginCheck(f.head1, Base.target());
  queue.advance(f.base.addedMark);
  const held = queue.view(f.head2);
  let refusal, race;
  try { queue.preview(f.head2, Base.target()); } catch (error) {
    refusal = { message: error.message, blockers: error.blockers };
  }
  try { queue.finishCheck(inFlight); } catch (error) { race = error.message; }
  const unrelated = Base.target();
  unrelated.members = unrelated.members.slice(1);
  const independent = queue.preview(f.head2, unrelated);
  queue.correct(request(f.head2, "performer_response", f.response));
  queue.correct(request(f.head2, "keep", f.keep));
  queue.advance(f.base.removedMark);
  const released = queue.view(f.head3);
  return { submitted, pending, scheduled, beforeHold, staged, held, refusal, race, independent, released };
}

function run() {
  const f = setup();
  const queue = start(f);
  const baseline = queue.preview(f.head1, Base.target());
  const round = Voting.startVoting(baseline.generation);
  const choices = Object.fromEntries(Base.target().members.map((member, i) => [member.uid, i === 3 ? 1 : 0]));
  const originalOutcome = Voting.vote(round, choices, 2);
  queue.transact(Base.request(f.head1, "report_triage", ...f.base.triage));
  const workflow = throughRelease(f, queue);
  const released = queue.preview(f.head3, Base.target());
  queue.correct(request(f.head3, "second_case", f.secondOpen));
  queue.correct(request(f.head3, "replacement_card", f.candidate));
  queue.correct(request(f.head3, "replace", f.replace));
  const beforeReplacement = queue.preview(f.head3, Base.target());
  const next = queue.advance(f.day4);
  const corrected = queue.preview(next, Base.target());
  return { version: Correction.VERSION, baseline, workflow, released, before_replacement: beforeReplacement,
    corrected, resolved_queue: queue.view(next), vote: { choices, original: originalOutcome,
      after: Voting.vote(round, choices, 2), round_hash: round.round_hash, generation_hash: round.generation_hash,
      history_hash: round.history_hash, result_hash: hash(originalOutcome) } };
}

if (require.main === module) process.stdout.write(JSON.stringify(run()) + "\n");
module.exports = { request, setup, start, throughRelease, run };