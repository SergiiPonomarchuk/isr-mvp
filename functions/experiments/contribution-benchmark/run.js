"use strict";

const Source = require("../../contribution-source");
const Card = require("../../contribution-review-card");
const Queue = require("../../contribution-review-queue");
const Base = require("../contribution-review-queue/example");
const { seal } = require("../contribution-source/fixtures");
const inputs = require("../../../specs/tasks/Contribution-assessment-benchmark-fixtures/inputs.json");
const reviews = require("../../../specs/tasks/Contribution-assessment-benchmark-fixtures/review.json");
const rubric = Base.rubric;
const { hash } = Source;

const OPERANDS = {
  time_hours: "hours", experience_normal: "relevant_practice_hours", experience_person: "relevant_practice_hours",
  experience_min: "relevant_practice_hours", result: "intended_outcome_ratio"
};

function ensure(ok, message) {
  if (!ok) throw new Error(message);
}

function cardEvidence(input) {
  return input.evidence.map(({ evidence_id, kind, text }) => ({ evidence_id, kind, text }));
}

function buildSource(input) {
  const snapshot = Base.snapshot(1, false);
  const source = snapshot.source;
  source.manifest.source_id = "benchmark_" + input.case_id;
  source.issues[0].issue_id = input.issue_id;
  Object.assign(source.issues[0].lifecycle[1], {
    effective_at: "2026-10-14T00:00:00.000Z", known_at: "2026-10-14T00:00:00.000Z"
  });
  for (const group of ["publics", "memberships", "contexts", "events", "marks"]) source[group][0].issue_id = input.issue_id;
  source.contexts[0].value_context.issue_id = input.issue_id;
  const capture = { event_id: input.event_id, task_id: "task_" + input.case_id, text: input.evidence[0].text };
  snapshot.captures = [capture];
  Object.assign(source.events[0], {
    event_id: input.event_id, action_id: "action_" + input.case_id, actor_uid: input.actor_uid, kind: input.kind,
    occurred_at: input.occurred_at, known_at: input.occurred_at, completed_at: input.kind === "task" ? input.occurred_at : null,
    content_hash: hash(capture)
  });
  source.marks[0].event_id = input.event_id;
  seal(source);
  return snapshot;
}

function itemLocation(item) {
  const domain = Number(item.split(".")[0]) - 1;
  const position = rubric.item_ids[domain]?.indexOf(item);
  ensure(position >= 0, "unknown_taxonomy_item");
  return [domain, position];
}

function constructCard(input, expected, binding) {
  const domains = rubric.item_ids.map(() => ({
    state: "not_engaged", score: null, items: null, confidence: 80, grounding: 0,
    reason: "The bounded fixture supplies no qualifying change in this domain.",
    evidence_refs: ["observation"]
  }));
  for (const effect of expected.effects) {
    const [domain, position] = itemLocation(effect.item);
    const target = domains[domain];
    ensure(target.state !== "supported_effect", "one_constructed_item_per_domain");
    Object.assign(target, { state: "supported_effect", score: effect.example_score,
      reason: effect.reason, evidence_refs: effect.evidence_refs, grounding: 20,
      items: Array(rubric.item_ids[domain].length).fill(null) });
    target.items[position] = { score: effect.example_score, reason: effect.reason, evidence_refs: effect.evidence_refs };
  }

  const operands = Object.fromEntries(Object.entries(OPERANDS).map(([key, unit]) => [key, {
    value: expected.values[key], unit, evidence_refs: key === "result" ? ["observation"] : ["measurements"],
    reason: key === "result" ? expected.result_basis : "Refer to this case’s constructed measurement log."
  }]));
  return { version: "queue-assessment-1", card_id: input.event_id, binding, rubric_hash: hash(rubric),
    taxonomy_version: "1.0", evidence: cardEvidence(input), intended_outcome: input.intended_outcome,
    outcome_evidence_refs: expected.outcome_refs, all_null_reason: expected.all_null_reason, operands, domains };
}

function exactReferences(actual, expected) {
  return hash([...actual].sort()) === hash([...expected].sort());
}

function assess(input, expected, card, binding) {
  const assessed = Card.inspect(card, binding, input.evidence[0].text, hash(rubric));
  const failures = [];
  const differences = (condition, code) => { if (!condition) failures.push(code); };
  differences(hash(card.evidence) === hash(cardEvidence(input)), "evidence_changed");
  differences(card.intended_outcome === input.intended_outcome &&
    exactReferences(card.outcome_evidence_refs, expected.outcome_refs), "outcome_binding");
  const missing = assessed.questions.map(question => question.key);
  differences((missing.length ? "needs_evidence" : "draft") === expected.status, "status");
  differences(hash(missing) === hash(expected.question ? [expected.question.key] : []), "missing_fields");
  for (const [key, unit] of Object.entries(OPERANDS)) {
    const operand = card.operands[key];
    differences(operand.unit === unit && operand.value === expected.values[key], "operand:" + key);
    differences(exactReferences(operand.evidence_refs, key === "result" ? ["observation"] : ["measurements"]),
      "operand_evidence:" + key);
  }
  const observedItems = [];
  card.domains.forEach((domain, index) => {
    if (domain.state !== "supported_effect") return;
    let mapped = false;
    domain.items.forEach((entry, position) => {
      if (entry === null) return;
      const item = rubric.item_ids[index][position];
      observedItems.push(item);
      const expectation = expected.effects.find(effect => effect.item === item);
      differences(!!expectation && Math.sign(entry.score) === expectation.sign &&
        Math.sign(domain.score) === expectation.sign, "effect:" + item);
      if (expectation) differences(exactReferences(domain.evidence_refs, expectation.evidence_refs) &&
        exactReferences(entry.evidence_refs, expectation.evidence_refs), "effect_evidence:" + item);
      mapped = true;
    });
    differences(mapped, "unsupported_domain:" + (index + 1));
  });
  differences(exactReferences(observedItems, expected.effects.map(effect => effect.item)), "effect_items");
  if (!expected.effects.length) differences(!!card.all_null_reason, "all_null_reason");
  return { missing, failures };
}

function exercise(input, expected) {
  ensure(expected.case_id === input.case_id && input.evidence[0].kind === "captured_text" &&
    input.evidence[0].known_at === input.occurred_at &&
    input.evidence.every(row => row.known_at <= Base.DAY(1)), "input_timeline");
  const snapshot = buildSource(input);
  const next = Base.change(snapshot, 2);
  Object.assign(next.source.marks[0], {
    mark_id: "good_" + input.case_id, known_at: Base.DAY(2), entries: [{ uid: "100", tag: "good" }]
  });
  seal(next.source);
  const source_hashes = [hash(snapshot), ...(expected.controls.includes("one_good") ? [hash(next)] : [])];
  const config = { source_hashes, rubric_hash: hash(rubric), decision_hashes: [] };
  const probe = Queue.create(config, rubric);
  const head = probe.advance(snapshot);
  const binding = probe.view(head).actions[0].binding;
  const card = constructCard(input, expected, binding);
  const revision = Base.revision(card);
  const rating = assess(input, expected, card, binding);
  const approval = Base.actionDecision(revision);
  const queue = Queue.create({ ...config, decision_hashes: [hash(approval)] }, rubric);
  queue.advance(snapshot);
  queue.transact(Base.request(head, "draft", revision));
  const before = queue.view(head);
  ensure(before.actions[0].status === expected.status && before.ready === false && !rating.failures.length,
    "benchmark_control_mismatch");
  const control = { id: input.case_id, split: input.split, input_hash: hash(input), review_hash: hash(expected),
    rating, card, before, previews: {} };
  if (expected.status === "needs_evidence") {
    try { queue.transact(Base.request(head, "invalid_approval", approval)); }
    catch (error) {
      ensure(error.message === "queue_needs_evidence", "unexpected_pending_refusal");
      control.approval_refusal = error.message;
    }
    ensure(control.approval_refusal && !queue.view(head).ready, "false_ready");
  } else {
    queue.transact(Base.request(head, "constructed_unit_approval", approval));
    control.previews.empty_marks = queue.preview(head, Base.target());
    if (source_hashes.length === 2) control.previews.one_good = queue.preview(queue.advance(next), Base.target());
  }
  return control;
}

function run() {
  ensure(inputs.version === "contribution-benchmark-inputs-1" && reviews.version === "contribution-benchmark-review-1" &&
    reviews.authority === "proposed_for_author_review" && inputs.cases.length === 12 && reviews.cases.length === 12,
  "benchmark_inputs");
  return { version: "contribution-benchmark-run-1", rubric_hash: hash(rubric),
    controls: inputs.cases.map((input, i) => exercise(input, reviews.cases[i])) };
}

if (require.main === module) process.stdout.write(JSON.stringify(run()) + "\n");
module.exports = { run, exercise, assess };
