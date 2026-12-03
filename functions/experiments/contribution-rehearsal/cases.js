"use strict";

const Controller = require("./controller");
const { hash } = require("../../contribution-source");
const { requireRehearsal: check } = require("./model");

function request(view, suffix = "") {
  return { instance_id: view.instance_id, actor_uid: view.next.actor_uid, journal_head: view.journal_head,
    step_id: view.next.id, operation_id: view.instance_id + "_" + view.next.id + suffix };
}

async function until(controller, instance, last) {
  let prior;
  let operation;
  while (true) {
    const view = await controller.view(instance, "10");
    if (!view.next) throw new Error("case_schedule");
    operation = request(view);
    prior = await controller.mutate(operation);
    if (view.next.id === last) return { prior, operation };
  }
}

async function refuse(action, expected) {
  let caught;
  try { await action(); } catch (error) { caught = error.message; }
  check(caught === expected, "expected_refusal_" + expected);
}

async function run(id, controller, store) {
  const main = "automated_main";
  const race = "automated_race";
  const state = () => controller.view(main, "10");
  if (id === 1) {
    const view = await state();
    check(view.sequence === 0 && view.counts.assessed === 2 && view.counts.required === 3 &&
      view.actions.some(row => row.questions.some(q => q.key === "time_hours")), "initial_coverage");
    await refuse(() => controller.mutate({ ...request(view), actor_uid: "102" }), "step_or_role_refused");
  } else if (id === 2) {
    await until(controller, main, "baseline_check");
    const view = await state();
    check(view.counts.assessed === 3 && view.refused.initial.message === "queue_incomplete" &&
      view.previews.baseline.board.members[2].C === 0, "completed_coverage");
  } else if (id === 3) {
    await until(controller, main, "released_check");
    const view = await state();
    check(view.refused.held.message === "queue_assessment_on_hold" &&
      view.previews.before_hold.board.members[0].C === 1 &&
      view.previews.independent.coverage.required.length === 2 &&
      view.previews.released.board.members[0].C === 1 && !view.holds.length, "hold_release");
  } else if (id === 4) {
    const { operation, prior } = await until(controller, main, "corrected_check");
    const cold = Controller.create(store);
    const view = await cold.view(main, "10");
    check(view.previews.corrected.board.members[0].C === .5 && view.cases[1].status === "resolved", "cold_replacement");
    check(hash(await cold.mutate(operation)) === hash(prior), "lost_response_replay");
    await refuse(() => cold.mutate({ ...operation, actor_uid: "102" }), "operation_conflict");
  } else if (id === 5) {
    await until(controller, race, "stage_hold");
    const view = await controller.view(race, "10");
    const stale = await controller.propose(request(view, "_stale"));
    await controller.mutate(request(view));
    await refuse(() => controller.finish(stale), "stale_check_or_step");
    await until(controller, race, "identity_check");
    const ended = await controller.view(race, "10");
    check(ended.refused.race.message === "queue_stale_check" && ended.holds.length === 1 &&
      ended.cases[0].status === "source_review" && ended.actions[0].event_id === "event_0", "race_outcome");
  } else if (id === 6) {
    const frame = await controller.audit();
    check(frame.instances[0].view.previews.corrected && frame.instances[1].view.refused.identity &&
      frame.instances[2].sequence === 0, "audit_stage");
    return frame;
  } else throw new Error("case_id");
  return { passed: id };
}

module.exports = { request, until, run };