"use strict";

const Source = require("./contribution-source");
const Assessment = require("./contribution-assessment");
const Voting = require("./contribution-voting");
const Card = require("./contribution-review-card");

const VERSION = "contribution-review-queue-1";
const REVIEWER = "constructed_unit_authority";
const LIMIT = 1024 ** 2;
const { hash } = Source;
const { requireQueue: check, fields, identifier, text, entries, stamp } = Card;

function freeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

function bounded(value) {
  check(Source.canonicalBytes(value) <= LIMIT, "limit");
}

function index(rows, key) {
  const result = new Map();
  for (const row of rows) {
    check(!result.has(row[key]), "duplicate");
    result.set(row[key], row);
  }
  return result;
}

function preserved(prior, next, key, cutoff) {
  const latest = index(next, key);
  const old = index(prior, key);
  for (const row of prior) check(latest.has(row[key]) && hash(latest.get(row[key])) === hash(row), "source_rewrite");
  for (const row of next) {
    if (cutoff && !old.has(row[key])) check((row.occurred_at ?? row.known_at) > cutoff, "backdated");
  }
}

function admit(snapshot, prior, sourcePins, seenRevisions) {
  bounded(snapshot);
  fields(snapshot, ["version", "parent", "source", "captures", "reports"]);
  const head = hash(snapshot);
  check(snapshot.version === VERSION && sourcePins.has(head), "source_pin");
  check(snapshot.parent === (prior?.head ?? null), "source_parent");
  const source = snapshot.source;
  const discovered = Source.inspectUnassessed(source);
  const manifest = source.manifest;
  check(source.issues.length === 1 && source.issues[0].lifecycle.length === 2 &&
    source.issues[0].lifecycle[1].known_at <= manifest.cutoff && manifest.actor_ids.length === 4 &&
    source.memberships.length === 1 && hash(source.memberships[0].member_ids) === hash(manifest.actor_ids), "source_scope");
  entries(source.events, 8);
  entries(snapshot.captures, 8);
  entries(snapshot.reports, 4);

  const events = index(source.events, "event_id");
  const captures = index(snapshot.captures, "event_id");
  const marks = index(source.marks, "event_id");
  const reports = index(snapshot.reports, "report_id");
  check(events.size === captures.size, "capture_universe");
  for (const event of source.events) {
    check(["task", "task_msg"].includes(event.kind), "unsupported_kind");
    const capture = captures.get(event.event_id);
    fields(capture, ["event_id", "task_id", "text"]);
    identifier(capture.task_id);
    text(capture.text);
    check(hash(capture) === event.content_hash, "capture_binding");
    const mark = marks.get(event.event_id);
    check((event.ordinal === null) === !mark, "mark_universe");
    if (mark) check(mark.membership_id === event.membership_id, "mark_membership");
  }
  for (const report of reports.values()) {
    fields(report, ["report_id", "event_id", "actor_uid", "known_at", "text"]);
    identifier(report.report_id);
    stamp(report.known_at);
    text(report.text);
    const event = events.get(report.event_id);
    check(event && event.ordinal !== null && manifest.actor_ids.includes(report.actor_uid) &&
      report.known_at >= event.known_at && report.known_at <= manifest.cutoff, "report_binding");
  }

  check(!seenRevisions.has(manifest.source_revision), "source_revision");
  if (prior) {
    const previous = prior.snapshot.source;
    const cutoff = previous.manifest.cutoff;
    check(manifest.cutoff > cutoff && manifest.source_id === previous.manifest.source_id &&
      hash(manifest.actor_ids) === hash(previous.manifest.actor_ids), "source_revision");
    for (const group of ["issues", "contexts", "publics", "memberships"]) {
      check(hash(previous[group]) === hash(source[group]), "source_rewrite");
    }
    preserved(previous.events, source.events, "event_id", cutoff);
    preserved(prior.snapshot.captures, snapshot.captures, "event_id");
    preserved(prior.snapshot.reports, snapshot.reports, "report_id", cutoff);
    for (const previousMark of previous.marks) {
      const next = marks.get(previousMark.event_id);
      check(next && (hash(next) === hash(previousMark) ||
        (next.mark_id !== previousMark.mark_id && next.known_at > cutoff &&
          next.known_at > previousMark.known_at)), "backdated_mark");
    }
    const earlierMarks = index(previous.marks, "event_id");
    for (const mark of source.marks) {
      if (!earlierMarks.has(mark.event_id)) check(mark.known_at > cutoff, "backdated_mark");
    }
  }

  const actions = new Map();
  for (const { event, context, publicSnapshot, mark } of discovered.required) {
    const capture = captures.get(event.event_id);
    const binding = {
      event_id: event.event_id, action_id: event.action_id, actor_uid: event.actor_uid, issue_id: event.issue_id,
      task_id: capture.task_id, kind: event.kind, content_hash: event.content_hash, captured_row_hash: hash(capture),
      context_id: context.context_id, context_hash: hash(context), public_id: publicSnapshot.public_id,
      public_hash: hash(publicSnapshot), membership_id: event.membership_id, membership_hash: event.membership_hash
    };
    actions.set(event.event_id, { event, capture, binding, mark });
  }
  return { head, snapshot, actions, reports, excluded: discovered.excluded };
}

function validateResponses(command, previous, returned, correction) {
  entries(command.responses, 12);
  const previousEvidence = index(previous?.command.card.evidence ?? [], "evidence_id");
  const candidateEvidence = index(command.card.evidence, "evidence_id");
  const responses = index(command.responses, "evidence_id");
  for (const [id, row] of previousEvidence) {
    check(candidateEvidence.has(id) && hash(candidateEvidence.get(id)) === hash(row), "evidence_rewrite");
  }
  if (!previous) {
    check(!responses.size, "response_without_question");
    return;
  }
  const questions = index(previous.draft.questions, "key");
  if (returned) questions.set("reviewer_request", { unit: null });
  if (correction) questions.set("correction_evidence", { unit: null });
  for (const row of responses.values()) {
    fields(row, ["evidence_id", "question", "source", "basis", "unit"]);
    text(row.source);
    text(row.basis);
    const question = questions.get(row.question);
    check(!previousEvidence.has(row.evidence_id) && candidateEvidence.has(row.evidence_id) &&
      question && row.unit === question.unit, "response_binding");
  }
  for (const id of candidateEvidence.keys()) {
    check(previousEvidence.has(id) || responses.has(id), "response_missing");
  }
}

function revise(command, action, state, rubricHash) {
  fields(command, ["kind", "event_id", "prior", "card", "responses"]);
  const revisions = [...state.revisions, ...state.corrections];
  const previous = revisions.at(-1);
  check(command.prior === (previous?.digest ?? null), "stale_revision");
  check(revisions.length < 4, "limit");
  const draft = Card.inspect(command.card, action.binding, action.capture.text, rubricHash);
  const correction_for = state.approval?.digest ?? null;
  validateResponses(command, previous, state.decisions.at(-1)?.record.disposition === "return_for_evidence", correction_for);
  if (correction_for) check(command.responses.length, "correction_evidence");
  const digest = hash({ command, correction_for });
  const revision = { command, draft, digest, correction_for };
  (correction_for ? state.corrections : state.revisions).push(revision);
  return digest;
}

function authority(record, decisions, earliest) {
  stamp(record.reviewed_at);
  text(record.reason);
  const digest = hash(record);
  check(record.reviewer === REVIEWER && decisions.has(digest), "decision_pin");
  check(record.reviewed_at >= earliest, "decision_time");
  return { record, digest };
}

function reviewAction(record, action, state, decisions) {
  fields(record, ["kind", "event_id", "revision", "prior_decision", "binding_hash",
    "reviewer", "reviewed_at", "disposition", "reason"]);
  const revision = state.revisions.at(-1);
  const previous = state.decisions.at(-1);
  check(!state.approval && revision && record.revision === revision.digest &&
    record.prior_decision === (previous?.digest ?? null) && record.binding_hash === hash(action.binding) &&
    previous?.record.revision !== record.revision, "decision_binding");
  const earliest = [action.event.known_at, previous?.record.reviewed_at].filter(Boolean).sort().at(-1);
  const decision = authority(record, decisions, earliest);
  check(["approve", "return_for_evidence"].includes(record.disposition), "disposition");
  if (record.disposition === "approve") {
    check(revision.draft.questions.length === 0, "needs_evidence");
    state.approval = decision;
  }
  state.decisions.push(decision);
  return decision.digest;
}

function reviewReport(record, admitted, work, reports, decisions) {
  fields(record, ["kind", "report_id", "report_hash", "target_event_hash", "target_approval",
    "reviewer", "reviewed_at", "disposition", "reason"]);
  const report = admitted.reports.get(record.report_id);
  const action = admitted.actions.get(report?.event_id);
  const approval = work.get(report?.event_id)?.approval;
  check(report && action && approval && !reports.has(record.report_id) &&
    record.report_hash === hash(report) && record.target_event_hash === hash(action.event) &&
    record.target_approval === approval.digest, "report_decision_binding");
  check(["reviewed_no_change", "requires_correction_decision"].includes(record.disposition), "disposition");
  const decision = authority(record, decisions, [report.known_at, approval.record.reviewed_at].sort().at(-1));
  reports.set(record.report_id, decision);
  return decision.digest;
}

function create(trusted, rubric) {
  bounded({ trusted, rubric });
  fields(trusted, ["source_hashes", "rubric_hash", "decision_hashes"]);
  for (const pins of [trusted.source_hashes, trusted.decision_hashes]) {
    check(Array.isArray(pins) && pins.every(pin => typeof pin === "string" && /^[a-f0-9]{64}$/.test(pin)) &&
      new Set(pins).size === pins.length, "pin");
  }
  const rubricHash = trusted.rubric_hash;
  Assessment.validateRubric(rubric, rubricHash);
  const sources = new Set(trusted.source_hashes);
  const decisions = new Set(trusted.decision_hashes);
  const seen = new Set();
  const receipts = new Map();
  let current = null;
  let work = new Map();
  let reports = new Map();

  function checkSize(snapshot, revisions, reportDecisions, extraReceipt) {
    bounded({ snapshot, revisions: [...revisions], report_decisions: [...reportDecisions],
      receipts: extraReceipt ? [...receipts.values(), extraReceipt] : [...receipts.values()] });
  }

  function advance(candidate) {
    bounded(candidate);
    const next = admit(structuredClone(candidate), current, sources, seen);
    checkSize(next.snapshot, work, reports);
    seen.add(next.snapshot.source.manifest.source_revision);
    current = next;
    return next.head;
  }

  function requireHead(head) {
    check(current && current.head === head, "stale_head");
  }

  function transact(request) {
    bounded(request);
    fields(request, ["version", "operation_id", "head", "commands"]);
    check(request.version === VERSION, "version");
    identifier(request.operation_id);
    const requestHash = hash(request);
    const replay = receipts.get(request.operation_id);
    if (replay) {
      check(replay.request_hash === requestHash, "replay_conflict");
      return replay;
    }
    requireHead(request.head);
    entries(request.commands, 12);
    check(request.commands.length, "empty_batch");
    const nextWork = structuredClone(work);
    const nextReports = structuredClone(reports);
    const addressed = new Set();
    const resultHashes = [];
    for (const command of structuredClone(request.commands)) {
      const report = command?.kind === "report_decision";
      const key = report ? command.report_id : command?.event_id;
      identifier(key);
      const address = (report ? "report/" : "event/") + key;
      check(!addressed.has(address), "duplicate_subject");
      addressed.add(address);
      if (report) {
        // A report depends on a decision committed before this batch.
        resultHashes.push(reviewReport(command, current, work, nextReports, decisions));
        continue;
      }
      const action = current.actions.get(key);
      check(action, "unknown_event");
      const state = nextWork.get(key) ?? { revisions: [], decisions: [], corrections: [], approval: null };
      if (command.kind === "revise") resultHashes.push(revise(command, action, state, rubricHash));
      else {
        check(command.kind === "action_decision", "command");
        resultHashes.push(reviewAction(command, action, state, decisions));
      }
      nextWork.set(key, state);
    }
    const receipt = freeze({ version: VERSION, operation_id: request.operation_id, request_hash: requestHash,
      source_head: current.head, result_hashes: resultHashes });
    checkSize(current.snapshot, nextWork, nextReports, receipt);
    work = nextWork;
    reports = nextReports;
    receipts.set(receipt.operation_id, receipt);
    return receipt;
  }

  function view(head) {
    requireHead(head);
    const cutoff = current.snapshot.source.manifest.cutoff;
    const blockers = [];
    const actions = [...current.actions].map(([eventId, source]) => {
      const state = work.get(eventId);
      const revision = state?.revisions.at(-1);
      const latestDecision = state?.decisions.at(-1);
      const questions = structuredClone(revision?.draft.questions ?? [
        { key: "card", prompt: "Supply an assessment of the captured action.", unit: null }
      ]);
      if (latestDecision?.record.disposition === "return_for_evidence" && latestDecision.record.revision === revision.digest) {
        questions.push({ key: "reviewer_request", prompt: latestDecision.record.reason, unit: null });
      }
      const approval = state?.approval ?? null;
      const reviewed = approval && approval.record.reviewed_at <= cutoff;
      const status = reviewed ? "assessed" : approval ? "approval_after_cutoff" : questions.length ? "needs_evidence" : "draft";
      if (!reviewed) blockers.push({ event_id: eventId, reason: status });
      if (source.mark.known_at > cutoff) blockers.push({ event_id: eventId, reason: "marks_after_cutoff" });
      return { event: source.event, capture: source.capture, binding: source.binding, status,
        revision: revision ?? null, revisions: state?.revisions ?? [], questions, approval,
        decisions: state?.decisions ?? [],
        corrections: state?.corrections ?? [] };
    });
    const reportRows = [...current.reports.values()].map(report => {
      const candidate = reports.get(report.report_id);
      const decision = candidate?.record.reviewed_at <= cutoff ? candidate : null;
      return { report, decision, status: decision?.record.disposition ?? "pending" };
    });
    const ids = rows => rows.map(row => row.event.event_id);
    const assessed = actions.filter(row => row.status === "assessed");
    return freeze(structuredClone({ version: VERSION, head, cutoff, actions, reports: reportRows,
      coverage: { required: ids(actions), assessed: ids(assessed),
        pending: ids(actions.filter(row => row.status !== "assessed")), excluded: current.excluded },
      counts: { required: actions.length, assessed: assessed.length,
        needs_evidence: actions.filter(row => row.status === "needs_evidence").length,
        drafts: actions.filter(row => row.status === "draft").length,
        open_reports: reportRows.filter(row => row.status === "pending").length,
        escalations: reportRows.filter(row => row.status === "requires_correction_decision").length +
          actions.reduce((sum, row) => sum + row.corrections.length, 0) },
      blockers, ready: !blockers.length }));
  }

  function preview(head, target) {
    const queue = view(head);
    check(queue.ready, "incomplete");
    const source = structuredClone(current.snapshot.source);
    check(Array.isArray(target?.members) && target.members.length === 4 &&
      new Set(target.members.map(member => member.uid)).size === 4 &&
      target.members.every(member => source.manifest.actor_ids.includes(member.uid)), "target_members");
    const marks = [...current.actions.values()].map(row => hash(row.mark));
    const approvals = queue.actions.map(row => row.approval.digest);
    source.assessments = queue.actions.map(({ event, revision, approval }) => ({
      assessment_id: revision.digest, issue_id: event.issue_id, event_id: event.event_id,
      event_hash: hash(event), known_at: approval.record.reviewed_at,
      domains: revision.command.card.domains.map(domain => domain.score), ...revision.draft.values,
      evidence_hash: hash({ revision: revision.digest, review: approval.digest, rubric: rubricHash })
    }));
    source.manifest.coverage.assessments = true;
    source.manifest.source_revision = hash({ head, events: queue.coverage.required,
      assessments: source.assessments.map(hash), approvals, marks, cutoff: queue.cutoff });
    for (const assessment of source.assessments) {
      source.manifest.record_hashes[Source.recordKey("assessments", assessment)] = hash(assessment);
    }
    const resolved = Source.resolve(source);
    check(hash(resolved.selected.map(row => row.event_id)) === hash(queue.coverage.required) &&
      hash(resolved.excluded) === hash(queue.coverage.excluded), "resolver_disagreement");
    const history = Source.toHistory(resolved);
    const generation = Voting.build(history, target);
    requireHead(head);
    return freeze({ version: VERSION, head, coverage: queue.coverage, approvals, marks,
      cutoff: queue.cutoff, source, resolved, history, generation });
  }

  return Object.freeze({ advance, transact, view, preview });
}

module.exports = { VERSION, REVIEWER, create };
