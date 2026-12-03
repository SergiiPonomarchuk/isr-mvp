"use strict";

const Model = require("./model");
const { hash } = require("../../contribution-source");
const { fields, identifier } = require("../../contribution-review-card");
const { requireRehearsal: check } = Model;
const keys = {
  control: instance => ["controls", instance],
  step: (instance, sequence) => ["steps", instance + "_" + sequence],
  receipt: id => ["receipts", id]
};

function permission(instance, actor) {
  check(Model.INSTANCES.includes(instance) && ["10", "100", "101", "102", Model.REVIEWER].includes(actor), "role_refused");
}

function primary(model, sequence, prior, request) {
  const step = model.steps[sequence];
  check(step && step.id === request.step_id && step.actor_uid === request.actor_uid, "step_or_role_refused");
  const result_hash = step.apply();
  const value = { version: Model.VERSION, sequence: sequence + 1, predecessor: prior, request, result_hash };
  const head = hash(value);
  return { value, head, receipt: { version: Model.VERSION, request_hash: hash(request),
    actor_uid: request.actor_uid, instance_id: request.instance_id, result_hash, journal_head: head,
    operation_id: request.operation_id } };
}

function order(a, b) {
  return a.seconds - b.seconds || a.nanoseconds - b.nanoseconds;
}

function create(store) {
  function requestShape(request) {
    fields(request, ["instance_id", "actor_uid", "operation_id", "journal_head", "step_id"]);
    permission(request.instance_id, request.actor_uid);
    identifier(request.operation_id);
    check(/^[a-f0-9]{64}$/.test(request.journal_head), "head_refused");
    identifier(request.step_id);
  }

  async function load(instance) {
    const model = Model.create(instance);
    const control = await store.get(keys.control(instance));
    let head = model.initial;
    if (!control) return { model, sequence: 0, head, control: null, committed: [] };
    const sequence = control.value.sequence;
    check(Number.isInteger(sequence) && sequence >= 1 && sequence <= model.steps.length, "control_sequence");
    const steps = await store.getMany(Array.from({ length: sequence }, (_, i) => keys.step(instance, i + 1)));
    const receipts = await store.getMany(steps.map((step, i) => {
      check(step?.value.sequence === i + 1, "step_missing");
      requestShape(step.value.request);
      return keys.receipt(step.value.request.operation_id);
    }));
    let last;
    const committed = steps.map((record, i) => {
      const request = record.value.request;
      check(request.instance_id === instance && request.journal_head === head, "step_binding");
      const expected = primary(model, i, head, request);
      check(hash(record.value) === expected.head && receipts[i] &&
        hash(receipts[i].value) === hash(expected.receipt), "receipt_binding");
      check(order(record.time, receipts[i].time) === 0 && order(record.request_time, receipts[i].request_time) === 0 && (!last || order(record.time, last) > 0), "native_order");
      head = expected.head;
      last = record.time;
      return { step: record, receipt: receipts[i] };
    });
    check(hash(control.value) === hash({ version: Model.VERSION, sequence, journal_head: head }) &&
      order(control.time, last) === 0, "control_binding");
    return { model, sequence, head, control, committed };
  }

  async function getReceipt(request) {
    const prior = await store.get(keys.receipt(request.operation_id));
    if (!prior) return null;
    check(prior.value.request_hash === hash(request), "operation_conflict");
    return prior.value;
  }

  async function propose(request) {
    requestShape(request);
    const replay = await getReceipt(request);
    if (replay) return { replay };
    const current = await load(request.instance_id);
    check(current.head === request.journal_head, "stale_check_or_step");
    const result = primary(current.model, current.sequence, current.head, request);
    return { request, prior: current.control?.value ?? null, current, result };
  }

  async function finish(plan) {
    if (plan.replay) return plan.replay;
    const { request, prior, current, result } = plan;
    return store.atomic(async tx => {
      const controlKey = keys.control(request.instance_id);
      const receiptKey = keys.receipt(request.operation_id);
      const oldReceipt = await tx.get(receiptKey);
      if (oldReceipt) {
        check(oldReceipt.value.request_hash === hash(request), "operation_conflict");
        return oldReceipt.value;
      }
      const oldControl = await tx.get(controlKey);
      check(hash(oldControl?.value ?? null) === hash(prior), "stale_check_or_step");
      const newControl = { version: Model.VERSION, sequence: current.sequence + 1, journal_head: result.head };
      tx.create(keys.step(request.instance_id, current.sequence + 1), result.value);
      tx.create(receiptKey, result.receipt);
      tx[oldControl ? "set" : "create"](controlKey, newControl);
      return result.receipt;
    });
  }

  async function mutate(request) { return finish(await propose(request)); }

  async function view(instance, actor) {
    permission(instance, actor);
    const current = await load(instance);
    return { instance_id: instance, actor_uid: actor, ...Model.wireView(current.model, current.sequence, current.head) };
  }

  async function audit() {
    const instances = [];
    for (const instance of Model.INSTANCES) {
      const record = await load(instance);
      instances.push({ instance, initial: record.model.initial, sequence: record.sequence, head: record.head,
        control: record.control, committed: record.committed, view: Model.wireView(record.model, record.sequence, record.head),
        previews: record.model.previews, earlier: record.model.earlier });
    }
    return { version: Model.VERSION, instances };
  }

  return { view, mutate, propose, finish, audit };
}

module.exports = { create, keys, permission };