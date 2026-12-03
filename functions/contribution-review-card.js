"use strict";

const Source = require("./contribution-source");
const Assessment = require("./contribution-assessment");
const MathRules = require("./contribution-offline");

const OPERANDS = {
  time_hours: "hours",
  experience_normal: "relevant_practice_hours",
  experience_person: "relevant_practice_hours",
  experience_min: "relevant_practice_hours",
  result: "intended_outcome_ratio"
};
const OPERAND_LABELS = {
  time_hours: "duration of this action",
  experience_normal: "usual relevant practice",
  experience_person: "performer's relevant practice",
  experience_min: "minimum relevant practice",
  result: "fraction of the intended outcome achieved"
};

function requireQueue(ok, code) {
  if (!ok) throw new Error("queue_" + code);
}

function fields(value, names) {
  requireQueue(value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length === names.length && names.every(name => Object.hasOwn(value, name)), "fields");
}

function identifier(value) {
  requireQueue(typeof value === "string" && /^[-a-zA-Z0-9_]{1,64}$/.test(value) &&
    !["__proto__", "constructor", "prototype"].includes(value), "id");
}

function text(value, limit = 2048) {
  requireQueue(typeof value === "string" && value.trim() && Buffer.byteLength(value) <= limit, "text");
}

function number(value, min, max = Infinity) {
  requireQueue(typeof value === "number" && Number.isFinite(value) && value >= min && value <= max, "number");
}

function entries(value, max) {
  requireQueue(Array.isArray(value) && value.length <= max, "limit");
}

function stamp(value) {
  requireQueue(typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) &&
    !value.startsWith("0000") && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value, "time");
}

function inspect(card, binding, literal, rubricHash) {
  fields(card, ["version", "card_id", "binding", "rubric_hash", "taxonomy_version", "evidence",
    "intended_outcome", "outcome_evidence_refs", "all_null_reason", "operands", "domains"]);
  requireQueue(card.version === "queue-assessment-1" && card.card_id === binding.event_id &&
    card.taxonomy_version === "1.0" && card.rubric_hash === rubricHash &&
    Source.hash(card.binding) === Source.hash(binding), "card_binding");
  requireQueue(Buffer.byteLength(JSON.stringify(card)) <= 32768, "limit");
  text(card.intended_outcome);
  entries(card.evidence, 12);
  const evidence = new Map();
  let captured = 0;
  for (const row of card.evidence) {
    fields(row, ["evidence_id", "kind", "text"]);
    identifier(row.evidence_id);
    text(row.text);
    requireQueue(!evidence.has(row.evidence_id) && ["captured_text", "supplied_synthetic_evidence",
      "logged_metric", "reviewed_estimate"].includes(row.kind), "evidence");
    if (row.kind === "captured_text") {
      requireQueue(row.text === literal, "literal");
      captured++;
    }
    evidence.set(row.evidence_id, row);
  }
  requireQueue(captured === 1, "literal");

  const questions = [];
  const ask = (key, prompt, unit = null) => questions.push({ key, prompt, unit });
  function references(ids, key, prompt) {
    entries(ids, 12);
    requireQueue(new Set(ids).size === ids.length && ids.every(id => evidence.has(id)), "references");
    if (!ids.length) ask(key, prompt);
  }
  references(card.outcome_evidence_refs, "outcome_evidence", "What evidence establishes the intended outcome?");
  fields(card.operands, Object.keys(OPERANDS));
  const values = {};
  for (const [key, unit] of Object.entries(OPERANDS)) {
    const operand = card.operands[key];
    fields(operand, ["value", "unit", "evidence_refs", "reason"]);
    text(operand.reason);
    if (operand.unit === null) ask(key + "_unit", "Confirm the unit: " + unit + ".", unit);
    else requireQueue(operand.unit === unit, "unit");
    references(operand.evidence_refs, key + "_evidence", "What supports the estimate of " + OPERAND_LABELS[key] + "?");
    if (operand.value === null) ask(key, "What was the " + OPERAND_LABELS[key] + " in " + unit + "?", unit);
    else {
      number(operand.value, key === "experience_min" ? Number.MIN_VALUE : 0);
      values[key] = operand.value;
    }
  }

  requireQueue(Array.isArray(card.domains) && card.domains.length === 10, "domains");
  let effects = 0;
  card.domains.forEach((domain, index) => {
    const key = "domain_" + (index + 1);
    fields(domain, ["state", "score", "confidence", "grounding", "reason", "evidence_refs", "items"]);
    number(domain.confidence, 0, 100);
    number(domain.grounding, 0, 40);
    text(domain.reason);
    references(domain.evidence_refs, key + "_evidence", "What supports the judgment for domain " + (index + 1) + "?");
    if (domain.state === "supported_effect") {
      number(domain.score, -100, 100);
      requireQueue(Number.isInteger(domain.score) && Array.isArray(domain.items) &&
        domain.items.length === Assessment.COUNTS[index], "items");
      domain.items.forEach((item, ordinal) => {
        if (item === null) return;
        fields(item, ["score", "reason", "evidence_refs"]);
        number(item.score, -100, 100);
        requireQueue(Number.isInteger(item.score), "items");
        text(item.reason);
        references(item.evidence_refs, key + "_item_" + (ordinal + 1), "What supports this taxonomy item judgment?");
      });
      effects++;
    } else {
      requireQueue(["not_engaged", "insufficient_evidence"].includes(domain.state) &&
        domain.score === null && domain.items === null, "domain_state");
      if (domain.state === "insufficient_evidence") ask(key, "Can the effect on domain " + (index + 1) + " be assessed?");
    }
  });
  if (effects) requireQueue(card.all_null_reason === null, "null_reason");
  else if (card.all_null_reason !== null) text(card.all_null_reason);
  else if (card.domains.every(domain => domain.state === "not_engaged")) {
    ask("all_null_reason", "Why does this action engage none of the ten domains?");
  }
  if (Object.keys(values).length === Object.keys(OPERANDS).length) MathRules.force({ kind: binding.kind, ...values });
  return { questions, values };
}

module.exports = { requireQueue, fields, identifier, text, entries, stamp, inspect };
