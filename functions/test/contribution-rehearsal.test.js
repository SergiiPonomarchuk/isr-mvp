"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { inventory } = require("../experiments/contribution-rehearsal/preflight");
const { guardEnv, keyPath } = require("../experiments/contribution-rehearsal/store");

test("rehearsal replays all three bounded journals and refuses stale native-style publication", async () => {
  const result = await inventory();
  assert.ok(result.complete);
  assert.ok(result.max_view_bytes < 64 * 1024);
  assert.equal(Object.keys(result.fixture_hashes).length, 3);
});

test("rehearsal accepts only the named synthetic project and admitted paths", () => {
  const env = { CONTRIBUTION_CORRECTION_REHEARSAL: "1", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
    GCLOUD_PROJECT: "demo-contribution-correction-review" };
  assert.doesNotThrow(() => guardEnv(env));
  assert.throws(() => guardEnv({ ...env, GCLOUD_PROJECT: "other_project" }), /emulator_required/);
  assert.throws(() => guardEnv({ ...env, FIRESTORE_EMULATOR_HOST: "localhost:8080" }), /emulator_required/);
  assert.match(keyPath(["controls", "human_main"]), /\/controls\/human_main$/);
  assert.throws(() => keyPath(["users", "human_main"]), /path_refused/);
  assert.throws(() => keyPath(["steps", "human_main_33"]), /path_refused/);
});