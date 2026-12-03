"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Benchmark = require("../experiments/contribution-benchmark/run");
const inputs = require("../../specs/tasks/Contribution-assessment-benchmark-fixtures/inputs.json");
const review = require("../../specs/tasks/Contribution-assessment-benchmark-fixtures/review.json");

test("benchmark separates pending controls from reviewed synthetic projections", () => {
  const controls = Benchmark.run().controls;
  assert.equal(controls.length, 12);
  const pending = controls.filter(row => row.approval_refusal);
  assert.deepEqual(pending.map(row => row.id), ["D3", "H2", "H3"]);
  assert.ok(pending.every(row => !Object.keys(row.previews).length));
  assert.equal(controls.flatMap(row => Object.values(row.previews)).length, 10);
  assert.ok(inputs.cases.every(row => !("effects" in row) && !("status" in row)));
});

test("a false-ready draft, altered evidence, source binding and reversed effect fail", () => {
  const d3 = inputs.cases[2], d3Review = review.cases[2];
  const pending = Benchmark.exercise(d3, d3Review).card;
  const guessed = structuredClone(pending);
  guessed.operands.time_hours.value = 1;
  const flags = Benchmark.assess(d3, d3Review, guessed, pending.binding).failures;
  assert.ok(flags.includes("status") && flags.includes("operand:time_hours"));
  const input = inputs.cases[5], expected = review.cases[5];
  const original = Benchmark.exercise(input, expected).card;
  const changed = structuredClone(original);
  changed.evidence[1].text += " Unsupported wider claim.";
  changed.domains[0].score = 25;
  changed.domains[0].items.find(Boolean).score = 25;
  assert.ok(Benchmark.assess(input, expected, changed, original.binding).failures.includes("evidence_changed"));
  assert.ok(Benchmark.assess(input, expected, changed, original.binding).failures.includes("effect:1.4.2.b"));
  changed.binding.event_id = "foreign_event";
  assert.throws(() => Benchmark.assess(input, expected, changed, original.binding), /queue_card_binding/);
});
