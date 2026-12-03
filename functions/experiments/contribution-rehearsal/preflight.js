"use strict";

const Controller = require("./controller");
const Model = require("./model");
const Memory = require("./memory");
const Cases = require("./cases");
const HTTP = require("./http");
const Store = require("./store");
const { hash } = require("../../contribution-source");
const { requireRehearsal: check } = Model;
const path = require("node:path");

async function inventory({ proof = false } = {}) {
  const memory = Memory.create();
  let current;
  const metrics = {};
  function begin(name) { metrics[name] = current = { reads: 0, writes: 0, commits: 0, bytes: 0 }; }
  const store = {
    async get(key) { current.reads++; Store.keyPath(key); return memory.get(key); },
    async getMany(keys) { current.reads += keys.length; keys.forEach(Store.keyPath); return memory.getMany(keys); },
    async atomic(fn) {
      current.commits++;
      current.bytes += 16384; // Reserve one entire permitted commit envelope.
      return memory.atomic(tx => fn({
        get: key => { current.reads++; Store.keyPath(key); return tx.get(key); },
        create: (key, value) => { current.writes++; Store.keyPath(key); tx.create(key, value); },
        set: (key, value) => { current.writes++; Store.keyPath(key); tx.set(key, value); }
      }));
    }
  };
  const controller = Controller.create(store);
  let automatic;
  for (let i = 1; i <= 6; i++) {
    begin("case_" + i);
    automatic = await Cases.run(i, controller, store);
  }
  begin("human");
  for (let i = 0; i < Model.create("human_main").steps.length; i++) {
    const currentView = await controller.view("human_main", "10");
    const admission = Cases.request(currentView);
    if (i === 12) {
      await controller.view("human_main", admission.actor_uid);
    }
    const receipt = await controller.mutate(admission);
    if (i === 15) check(hash(await controller.mutate(admission)) === hash(receipt), "human_retry");
    if (admission.actor_uid !== "10") await controller.view("human_main", admission.actor_uid);
  }
  const final = await controller.audit();
  const projectionBytes = Buffer.byteLength(JSON.stringify(final));
  check(projectionBytes <= 1024 ** 2 && automatic.instances[2].sequence === 0 &&
    final.instances.every(item => item.view.next === null), "preflight_completion");
  for (const [name, counts] of Object.entries(metrics)) {
    check(counts.reads <= (name === "human" ? 2048 : 1024) && counts.writes <= 256 &&
      counts.commits <= 96 && counts.bytes <= 512 * 1024, "preflight_budget");
  }
  check(Object.values(metrics).reduce((sum, row) => sum + row.reads, 0) <= 8192, "session_inventory");
  const page = HTTP.asset(path.resolve(__dirname, "../../../prototype"), HTTP.ENTRY).bytes.toString("utf8");
  check(page.includes('src="js/correction-review-fixture.js"') && !/src="(?:https?:|firebase-config\.js)/.test(page), "preview_assets");
  let wrongMode = false;
  try { HTTP.asset(path.resolve(__dirname, "../../../prototype"), "/main.html"); } catch { wrongMode = true; }
  check(wrongMode, "default_off");
  const summary = { version: Model.VERSION, complete: true, metrics, projection_bytes: projectionBytes,
    fixture_hashes: Object.fromEntries(Model.INSTANCES.map(instance => [instance, Model.create(instance).initial])),
    earlier_hash: hash(final.instances[0].earlier),
    corrected_hash: final.instances[0].view.previews.corrected.generation_hash,
    max_view_bytes: Math.max(...final.instances.map(row => Buffer.byteLength(JSON.stringify(row.view)))) };
  if (!proof) return summary;
  return { summary, frame: { ...final, rpc: { total: { reads: 0, writes: 0, bytes: 0, commits: 0 },
    paths: 0, cases: [], rpc_head: null }, api: { calls: 0, mutations: 0, api_head: null } } };
}

if (require.main === module) inventory().then(value => console.log(JSON.stringify(value))).catch(error => {
  console.error(error.stack);
  process.exitCode = 1;
});
module.exports = { inventory };