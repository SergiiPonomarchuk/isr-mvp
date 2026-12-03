"use strict";

const { hash } = require("./contribution-source");
const { fields, identifier, text, entries, stamp, requireQueue } = require("./contribution-review-card");
const VERSION = "contribution-correction-1";
const COMMON = ["kind", "case_id", "event_id", "case_revision", "approval"];
const EVIDENCE_KINDS = ["logged_metric", "supplied_synthetic_evidence", "reviewed_estimate"];
const DECISIONS = ["hold", "keep", "replace", "source_review"];
const DISPUTED_FIELDS = ["intended_outcome", "result", "time_hours", "experience_normal",
  "experience_person", "experience_min", "domains", "event_identity"];

function configure(config) {
  fields(config, ["reviewer", "submission_pins", "decision_pins"]);
  identifier(config.reviewer);
  for (const pins of [config.submission_pins, config.decision_pins]) {
    requireQueue(Array.isArray(pins) && pins.every(pin => typeof pin === "string" && /^[a-f0-9]{64}$/.test(pin)) &&
      new Set(pins).size === pins.length, "correction_pin");
  }
  return { reviewer: config.reviewer, submissions: new Set(config.submission_pins), decisions: new Set(config.decision_pins) };
}

function evidenceIdentity(row) {
  return hash({ actor_uid: row.actor_uid, known_at: row.known_at, kind: row.kind,
    text: row.text, basis: row.basis, report_hash: row.report_hash });
}

function available(record, cutoff) {
  return record.published_at <= cutoff && record.reviewed_at <= cutoff;
}

function caseStatus(item, cutoff) {
  let hold = null;
  let status = "open";
  let resolution = null;
  for (const record of item.decisions) {
    if (!available(record, cutoff)) break;
    if (record.kind === "hold") hold = record;
    if (record.kind === "source_review") status = "source_review";
    if (record.kind === "keep" || record.kind === "replace") {
      hold = null;
      status = "resolved";
      resolution = record;
    }
  }
  return { status, hold, resolution };
}

function selected(cases, eventId, state, cutoff) {
  let revision = state?.revisions.at(-1) ?? null;
  let approval = state?.approval ?? null;
  let knownAt = approval?.record.reviewed_at ?? null;
  let hold = null;
  const lineage = [];
  for (const item of cases.values()) {
    if (item.event_id !== eventId) continue;
    const view = caseStatus(item, cutoff);
    lineage.push(...item.decisions.filter(record => available(record, cutoff)).map(hash));
    hold = view.hold;
    if (view.resolution?.kind === "replace") {
      const record = view.resolution;
      revision = state.corrections.find(candidate => candidate.digest === record.candidate);
      requireQueue(revision, "correction_selection");
      approval = { record, digest: hash(record) };
      knownAt = record.published_at;
    }
  }
  return { revision, approval, knownAt, hold, lineage };
}

function checkEvidence(row, action, current, cutoff, previous) {
  fields(row, ["evidence_id", "actor_uid", "known_at", "kind", "text", "basis", "report_id", "report_hash"]);
  identifier(row.evidence_id);
  identifier(row.actor_uid);
  stamp(row.known_at);
  text(row.text);
  text(row.basis);
  requireQueue(EVIDENCE_KINDS.includes(row.kind) &&
    current.snapshot.source.manifest.actor_ids.includes(row.actor_uid) &&
    row.known_at >= [action.event.known_at, previous?.known_at].filter(Boolean).sort().at(-1) &&
    row.known_at <= cutoff, "correction_evidence");
  if (row.report_id === null) requireQueue(row.report_hash === null, "correction_report");
  else {
    const report = current.reports.get(row.report_id);
    requireQueue(report && row.report_hash === hash(report) && report.event_id === action.event.event_id &&
      row.actor_uid === report.actor_uid && row.known_at === report.known_at && row.text === report.text, "correction_report");
  }
}

function applyEvidence(command, cases, item, action, current, cutoff, policy) {
  fields(command, [...COMMON, "evidence"]);
  requireQueue(policy.submissions.has(hash({ head: current.head, command })), "correction_submission_pin");
  const row = command.evidence;
  checkEvidence(row, action, current, cutoff, item.evidence.at(-1));
  for (const earlier of cases.values()) {
    if (earlier.event_id !== command.event_id) continue;
    requireQueue(!earlier.evidence.some(prior => evidenceIdentity(prior) === evidenceIdentity(row) ||
      (row.report_id !== null && prior.report_id === row.report_id)), "correction_duplicate_evidence");
  }
  requireQueue(!item.evidence.some(prior => prior.evidence_id === row.evidence_id), "correction_duplicate_evidence");
  entries([...item.evidence, row], 12);
  item.evidence.push(row);
}

function applyDecision(command, item, status, action, current, cutoff, policy, work) {
  fields(command, [...COMMON, "reviewer", "reviewed_at", "published_at", "reason", "evidence_ids",
    "disputed_fields", "needed_evidence", "candidate"]);
  requireQueue(DECISIONS.includes(command.kind) && policy.decisions.has(hash({ head: current.head, command })) &&
    command.reviewer === policy.reviewer && command.reviewer !== action.event.actor_uid &&
    !current.snapshot.source.manifest.actor_ids.includes(command.reviewer), "correction_decision_pin");
  stamp(command.reviewed_at);
  stamp(command.published_at);
  text(command.reason);
  entries(command.evidence_ids, 12);
  entries(command.disputed_fields, DISPUTED_FIELDS.length);
  const evidence = command.evidence_ids.map(id => item.evidence.find(row => row.evidence_id === id));
  requireQueue(evidence.length && evidence.every(Boolean) && new Set(command.evidence_ids).size === evidence.length &&
    new Set(command.disputed_fields).size === command.disputed_fields.length &&
    command.disputed_fields.every(name => DISPUTED_FIELDS.includes(name)), "correction_decision_evidence");
  const latest = item.decisions.at(-1);
  const earliest = [action.event.known_at, latest?.published_at, ...evidence.map(row => row.known_at)].filter(Boolean).sort().at(-1);
  requireQueue(command.reviewed_at >= earliest && command.published_at >= command.reviewed_at &&
    command.published_at > cutoff, "correction_time");
  if (command.kind === "hold") {
    requireQueue(!status.hold && command.disputed_fields.length, "correction_hold");
    text(command.needed_evidence);
  } else requireQueue(command.needed_evidence === null, "correction_fields");
  if (command.kind === "replace") {
    const candidate = item.candidates.at(-1);
    const revision = work.corrections.at(-1);
    requireQueue(status.status !== "source_review" && candidate && revision &&
      command.candidate === candidate.digest && candidate.digest === revision.digest &&
      revision.correction_for === command.approval && revision.draft.questions.length === 0 &&
      command.reviewed_at >= candidate.prepared_at &&
      revision.command.responses.some(response => command.evidence_ids.includes(response.evidence_id)), "correction_candidate");
  } else requireQueue(command.candidate === null, "correction_fields");
  if (command.kind === "keep") requireQueue(status.status !== "source_review", "correction_source_review");
  if (command.kind === "source_review") requireQueue(status.status !== "source_review" &&
    command.disputed_fields.includes("event_identity"), "correction_source_review");
  item.decisions.push(command);
}

function apply(cases, command, current, policy, work, revise) {
  identifier(command?.case_id);
  identifier(command.event_id);
  const cutoff = current.snapshot.source.manifest.cutoff;
  const action = current.actions.get(command.event_id);
  const selection = selected(cases, command.event_id, work, cutoff);
  requireQueue(action && selection.approval && selection.knownAt <= cutoff &&
    command.approval === selection.approval.digest, "correction_approval");

  let item = cases.get(command.case_id);
  if (command.kind === "open") {
    const open = [...cases.values()].some(row => row.event_id === command.event_id && caseStatus(row, cutoff).status !== "resolved");
    requireQueue(!item && !open && command.case_revision === null, "correction_open");
    item = { case_id: command.case_id, event_id: command.event_id, approval: command.approval,
      evidence: [], candidates: [], decisions: [] };
  } else {
    requireQueue(item && item.event_id === command.event_id && item.approval === command.approval &&
      hash(item) === command.case_revision, "correction_stale_case");
  }
  const status = caseStatus(item, cutoff);
  const pending = item.decisions.at(-1);
  requireQueue(status.status !== "resolved" && (!pending || available(pending, cutoff)), "correction_case_closed_or_pending");
  if (command.kind === "open" || command.kind === "evidence") {
    applyEvidence(command, cases, item, action, current, cutoff, policy);
  } else if (command.kind === "candidate") {
    fields(command, [...COMMON, "revision"]);
    requireQueue(command.revision?.kind === "revise" && command.revision.event_id === command.event_id &&
      status.status !== "source_review", "correction_candidate");
    const digest = revise(command.revision, action, work, selection.approval);
    const candidate = work.corrections.at(-1);
    for (const response of candidate.command.responses) {
      const evidence = item.evidence.find(row => row.evidence_id === response.evidence_id);
      const value = candidate.command.card.evidence.find(row => row.evidence_id === response.evidence_id);
      requireQueue(evidence && value.kind === evidence.kind && value.text === evidence.text, "correction_candidate_evidence");
    }
    item.candidates.push({ digest, prepared_at: cutoff });
  } else {
    applyDecision(command, item, status, action, current, cutoff, policy, work);
  }
  cases.set(item.case_id, item);
  return hash(item);
}

function describe(cases, cutoff) {
  return [...cases.values()].map(item => ({
    ...item, revision: hash(item), ...caseStatus(item, cutoff),
    pending_decision: item.decisions.find(record => !available(record, cutoff)) ?? null
  }));
}

module.exports = { VERSION, configure, apply, selected, describe };