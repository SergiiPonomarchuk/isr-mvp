"use strict";

const assert = require("node:assert/strict");
const C = require("../functions/contribution-offline");
const Voting = require("../functions/contribution-voting");
const {actions} = require("./compare_contribution_mappings");
const {rows, ids, groups} = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
const weights = {w_relevance:0.4, w_expertise:0.3, w_contribution:0.3};
const cutoff = "2026-12-12T00:00:00.000Z";
const EPS = 1e-9;
const sign = x => Math.abs(x) <= EPS ? 0 : Math.sign(x);
const q = x => +x.toFixed(6);

function activation(work, conflicts) {
  const cr = Array(36).fill(null);
  for (const [key, value] of Object.entries(conflicts)) cr[Number(key) - 1] = value;
  return {cr, cs:{work, family:null, private:null, crisis:null}};
}

function histories(tests, size, active) {
  const names = tests.map(t => t.name);
  const preferences = Array(36).fill(null);
  preferences[30] = 65;
  const metadata = names.map((name, i) => ({
    action_id:name, actor_uid:"seat-" + (i % size + 1), issue_id:"issue-" + name,
    closed:true, occurred_at:"2026-12-11T00:00:00.000Z",
    kind:"task", time_hours:1, experience_normal:1, experience_person:1,
    experience_min:1, result:1, marks:{member_ids:[], entries:[]},
    historical_snapshot:{
      version:C.CONTEXT, taxonomy_version:"1.0", issue_id:"issue-" + name,
      snapshot_id:"snapshot-" + name, parameters_version:"controls-1", public_vov_version:"fixture-1",
      effective_from:"2026-12-10T00:00:00.000Z", preferences,
      activation:activation(null, active ? {31:0.25} : {})
    }
  }));
  return ["old", "revised"].map(key => Voting.freezeHistory({
    source_id:"mapping-replay", cutoff,
    actions:tests.map((t, i) => ({...metadata[i], ...t[key]}))
  }));
}

function order(a, b) {
  let any = false, reversal = false;
  for (let i = 0; i < a.length; i++) {
    for (let j = i + 1; j < a.length; j++) {
      const x = sign(a[i] - a[j]);
      const y = sign(b[i] - b[j]);
      if (x !== y) any = true;
      if (x * y === -1) reversal = true;
    }
  }
  const top = xs => xs.map((x, i) => !sign(x - Math.max(...xs)) ? i : -1).filter(i => i >= 0);
  return {any, reversal, top:a.length && top(a).join() !== top(b).join()};
}

function summary(draws, tests, active) {
  const h = histories(tests, draws[0].length, active);
  const counts = {
    draws:draws.length, members:0, publicsWithWeightChange:0, changedWeights:0,
    changedActiveWeights:0, changedInactiveWeights:0, zeroTransitions:0,
    actionOrder:0, actionReversal:0, actionTop:0, memberOrder:0, memberReversal:0, memberTop:0,
    voteOrder:0, voteReversal:0, voteTop:0, totalWeightChanged:0, maxWeightDelta:0, maxTotalWeightDelta:0
  };
  let firstReversal = null, maxWeightExample = null;
  let appliedCurrent = 0, appliedHistory = 0;
  for (const [index, draw] of draws.entries()) {
    const input = {
      version:Voting.VERSION, calculation_version:C.ITEM_VERSION, public_id:"draw-" + (index + 1),
      members:draw.map((slot, i) => ({uid:"seat-" + (i + 1), R:1, E:1, values:rows[slot]})),
      activation:activation(active ? 0.5 : null, active ? {1:0.5,31:0.5} : {}), weights
    };
    const [left, right] = h.map(history => Voting.build(history, input));
    assert.deepEqual(left.public_input, right.public_input);
    const before = left.board.members;
    const after = right.board.members;
    const oldActs = left.diagnostics.actions;
    const newActs = right.diagnostics.actions;
    assert.equal(oldActs.length, 4);
    assert.equal(newActs.length, 4);
    assert.equal(oldActs.find(x => x.action_id === "C").contribution,
                 newActs.find(x => x.action_id === "C").contribution);
    assert.ok([...oldActs,...newActs].every(x => x.force === 1 && x.marks === 0));
    assert.ok(before.every((x, i) => x.R_norm === 1 && x.E_norm === 1 &&
      x.R_norm === after[i].R_norm && x.E_norm === after[i].E_norm));
    assert.ok(oldActs.every((x, i) => JSON.stringify(x.historical_factors) ===
      JSON.stringify(newActs[i].historical_factors)));
    appliedCurrent += Number(C.preparePublic(left.public_input).current_factors.used.length > 0);
    appliedHistory += Number(oldActs.some(x => x.historical_factors.used.length > 0));
    const touched = new Set(oldActs.map(x => x.actor_uid));
    const a = order(oldActs.map(x => x.contribution), newActs.map(x => x.contribution));
    const m = order(before.map(x => x.C_norm), after.map(x => x.C_norm));
    const w = order(before.map(x => x.voting_weight), after.map(x => x.voting_weight));
    const zeros = before.filter((x,i) => !x.voting_weight !== !after[i].voting_weight).length;
    if (!zeros && before.every(x => x.voting_weight > EPS) && after.every(x => x.voting_weight > EPS)) {
      assert.deepEqual(w, m);
    }
    counts.members += before.length;
    counts.actionOrder += Number(a.any);
    counts.actionReversal += Number(a.reversal);
    counts.actionTop += Number(a.top);
    counts.memberOrder += Number(m.any);
    counts.memberReversal += Number(m.reversal);
    counts.memberTop += Number(m.top);
    counts.zeroTransitions += zeros;
    counts.voteOrder += Number(w.any);
    counts.voteReversal += Number(w.reversal);
    counts.voteTop += Number(w.top);
    const meanAbs = board => board.reduce((s,x) => s + Math.abs(x.C), 0) / board.length;
    const stats = (board, actions) => ({
      meanAbsC:q(meanAbs(board)),
      totalWeight:q(board.reduce((sum,x) => sum + x.voting_weight,0)),
      actions:actions.map(x => [x.action_id, x.actor_uid, q(x.alignment), q(x.contribution), x.shared_items]),
      members:board.filter(x => touched.has(x.uid)).map(x => [x.uid,q(x.C),q(x.C_norm),q(x.voting_weight)])
    });
    const detail = () => ({draw:index+1, before:stats(before,oldActs), after:stats(after,newActs)});
    if (m.reversal && !firstReversal) firstReversal = detail();

    const totalDelta = after.reduce((sum,x,i) => sum + x.voting_weight - before[i].voting_weight, 0);
    counts.totalWeightChanged += Number(sign(totalDelta) !== 0);
    counts.maxTotalWeightDelta = Math.max(counts.maxTotalWeightDelta, Math.abs(totalDelta));
    let changed = 0;
    for (const [i, member] of before.entries()) {
      const delta = after[i].voting_weight - member.voting_weight;
      if (sign(delta)) {
        changed++;
        if (touched.has(member.uid)) counts.changedActiveWeights++;
        else counts.changedInactiveWeights++;
      }
      if (Math.abs(delta) > counts.maxWeightDelta) {
        counts.maxWeightDelta = Math.abs(delta);
        maxWeightExample = {...detail(), seat:member.uid};
      }
    }
    counts.changedWeights += changed;
    counts.publicsWithWeightChange += Number(changed > 0);
    if (draws.length === 1) firstReversal = detail();
  }
  return {...counts, maxWeightDelta:q(counts.maxWeightDelta), maxTotalWeightDelta:q(counts.maxTotalWeightDelta),
    appliedCurrent, appliedHistory, firstReversal, maxWeightExample};
}

const baseline = actions(ids, false), strengthened = actions(ids, true);
for (const [size, draws] of Object.entries(groups)) {
  console.log(JSON.stringify({size, active:summary(draws, baseline, true),
    neutral:summary(draws, baseline, false), strengthened:summary(draws, strengthened, true)}));
}
