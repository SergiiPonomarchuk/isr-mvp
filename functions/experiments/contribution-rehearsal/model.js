"use strict";

const Source = require("../../contribution-source");
const Queue = require("../../contribution-review-queue");
const Voting = require("../../contribution-voting");
const Base = require("../contribution-review-queue/example");
const Example = require("../contribution-correction/example");
const { hash } = Source;
const VERSION = "contribution-rehearsal-1";
const REVIEWER = "independent_fixture_reviewer";
const INSTANCES = ["automated_main", "automated_race", "human_main"];

function requireRehearsal(ok, code) {
  if (!ok) throw new Error(code);
}

function create(instance, fixture = Example.setup()) {
  requireRehearsal(INSTANCES.includes(instance), "instance_refused");
  const { base, head1, head2, head3 } = fixture;
  const trusted = { ...base.trusted, source_hashes: [...base.trusted.source_hashes, hash(fixture.day4)] };
  const queue = Queue.create(trusted, Base.rubric, fixture.config);
  const originalTarget = Base.target();
  const independent = Base.target();
  independent.members = independent.members.slice(1);
  const previews = {};
  const refused = {};
  let head = queue.advance(base.initial);
  queue.transact(Base.request(head, "seed_cards", ...base.requests));
  queue.transact(Base.request(head, "seed_approvals", base.reviews[0], base.reviews[2]));
  // Recreate the pre-correction historical round separately using the pinned
  // complete baseline. It is never rebuilt from the later corrected state.
  const earlierQueue = Example.start(fixture);
  const earlierPreview = earlierQueue.preview(head, originalTarget);
  const earlierRound = Voting.startVoting(earlierPreview.generation);
  const votes = Object.fromEntries(originalTarget.members.map((member, n) => [member.uid, n === 3 ? 1 : 0]));
  const earlierOutcome = Voting.vote(earlierRound, votes, 2);
  const earlier = { cutoff: earlierPreview.cutoff, generation_hash: earlierRound.generation_hash,
    round_hash: earlierRound.round_hash, history_hash: earlierRound.history_hash,
    board: earlierRound.board, votes, outcome: earlierOutcome };
  const reviewer = (id, label, apply) => ({ id, label, actor_uid: REVIEWER, apply });
  const member = (actor_uid, id, label, apply) => ({ id, label, actor_uid, apply });
  const fullActor = originalTarget.members[0].uid;
  const checkTarget = (id, target) => {
    previews[id] = queue.preview(head, target);
    return previews[id].generation.generation_hash;
  };
  const refuseCheck = (id, expected, target) => {
    try { queue.preview(head, target); } catch (error) {
      if (error.message !== expected) throw error;
      refused[id] = { message: error.message, blockers: error.blockers ?? queue.view(head).blockers };
      return hash(refused[id]);
    }
    throw new Error("expected_check_refusal");
  };
  const review = (id, command) => queue.correct(Example.request(head, id, command)).result_hashes[0];
  const advance = source => (head = queue.advance(source));
  const steps = [
    member(fullActor, "initial_check", "Check current coverage", () => refuseCheck("initial", "queue_incomplete", originalTarget)),
    member(base.rows[1].event.actor_uid, "duration", "Supply the 15-minute duration", () =>
      queue.transact(Base.request(head1, "duration", base.response)).result_hashes[0]),
    reviewer("approve_duration", "Approve reviewed date-error comment", () =>
      queue.transact(Base.request(head1, "approve_duration", base.reviews[1])).result_hashes[0]),
    member(fullActor, "baseline_check", "Check the complete history", () => checkTarget("baseline", originalTarget)),
    reviewer("triage", "Review the two saved reports", () =>
      hash(queue.transact(Base.request(head, "report_triage", ...base.triage)).result_hashes)),
    member(base.initial.reports[1].actor_uid, "open", "Open the posting dispute", () => review("open", fixture.open)),
    member(fullActor, "before_hold_check", "Check while the report is pending", () => checkTarget("before_hold", originalTarget)),
    reviewer("stage_hold", "Approve the proposed hold", () => review("stage_hold", fixture.hold)),
    reviewer("publish_hold", "Verify and publish the hold", () => {
      if (instance === "automated_race") {
        const token = queue.beginCheck(head, originalTarget);
        advance(base.addedMark);
        try { queue.finishCheck(token); } catch (error) {
          requireRehearsal(error.message === "queue_stale_check", "unexpected_race");
          refused.race = { message: error.message, blockers: [] };
          return hash({ head, refusal: error.message });
        }
        throw new Error("stale_check_published");
      }
      return advance(base.addedMark);
    }),
    member(fullActor, "held_check", "Check the held posting", () => refuseCheck("held", "queue_assessment_on_hold", originalTarget)),
    member(independent.members[0].uid, "independent_check", "Check unaffected members", () => checkTarget("independent", independent))
  ];
  if (instance === "automated_race") steps.push(
    member(base.initial.reports[1].actor_uid, "identity_evidence", "Submit the event identity evidence", () => review("identity_evidence", fixture.identityEvidence)),
    reviewer("identity_review", "Escalate the event identity", () => review("identity_review", fixture.identity)),
    reviewer("identity_publish", "Verify the escalation", () => advance(base.removedMark)),
    member(fullActor, "identity_check", "Check while identity is disputed", () => refuseCheck("identity", "queue_assessment_on_hold", originalTarget))
  );
  else steps.push(
    member(fullActor, "performer_response", "Supply evidence about the posting window", () => review("performer_response", fixture.response)),
    reviewer("approve_release", "Confirm the original assessment", () => review("approve_release", fixture.keep)),
    reviewer("publish_release", "Verify and release the hold", () => advance(base.removedMark)),
    member(fullActor, "released_check", "Check after release", () => checkTarget("released", originalTarget)),
    member(base.initial.reports[1].actor_uid, "new_evidence", "Submit the new posting log", () => review("new_evidence", fixture.secondOpen)),
    reviewer("prepare_replacement", "Prepare the replacement assessment", () => review("prepare_replacement", fixture.candidate)),
    reviewer("approve_replacement", "Approve the exact replacement", () => review("approve_replacement", fixture.replace)),
    reviewer("publish_replacement", "Verify and publish the replacement", () => advance(fixture.day4)),
    member(fullActor, "corrected_check", "Check with the corrected assessment", () => checkTarget("corrected", originalTarget))
  );
  const view = () => queue.view(head);
  const initial = hash({ version: VERSION, instance, queue: view(), earlier, steps: steps.map(({ apply, ...rest }) => rest) });
  const validateEarlier = () => requireRehearsal(hash(earlierOutcome) === hash(Voting.vote(earlierRound, votes, 2)), "earlier_vote_changed");
  return { initial, earlier, steps, view, previews, refused, validateEarlier };
}

function wireView(model, sequence, journalHead) {
  model.validateEarlier();
  const next = model.steps[sequence];
  const current = model.view();
  const { actions, reports, cases, holds, counts, blockers, cutoff, ready } = current;
  return { version: VERSION, sequence, journal_head: journalHead, cutoff, ready, counts, blockers,
    actions: actions.map(row => ({
      event_id: row.event.event_id, actor_uid: row.event.actor_uid, text: row.capture.text, status: row.status,
      questions: row.questions, approval: row.approval?.digest ?? null, card: row.revision?.command.card ?? null,
      candidate: row.corrections.at(-1)?.command.card ?? null, available_at: row.assessment_known_at ?? null
    })),
    reports: reports.map(row => ({ text: row.report.text, status: row.status, reason: row.decision?.record.reason ?? null })),
    cases, holds, earlier: model.earlier,
    previews: Object.fromEntries(Object.entries(model.previews).map(([key, preview]) => [key, {
      cutoff: preview.cutoff, coverage: preview.coverage, generation_hash: preview.generation.generation_hash,
      diagnostics: preview.generation.diagnostics, board: preview.generation.board
    }])),
    refused: model.refused,
    next: next ? { id: next.id, label: next.label, actor_uid: next.actor_uid } : null };
}

module.exports = { VERSION, REVIEWER, INSTANCES, create, wireView, requireRehearsal };