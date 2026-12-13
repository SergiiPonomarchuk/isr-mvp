"use strict";

// Read-only comparison on the public draws from analyze_values_coverage.py.
const assert = require("node:assert/strict");
const items = require("../functions/contribution-items");
const {aggregateProfiles} = require("../functions/contribution-offline");
const specs = {
  A: {"1.1.2.a":40, "10.2.2.a":-60, "1.4.2.a":-80},
  B: {"7.1.1.a":60, "1.4.2.a":-40, "3.2.1.a":40},
  C: {"4.3.2.b":80, "5.2.1.a":80},
  D: {"2.1.2.a":60, "9.2.1.a":-60, "8.2.1.a":40}
};
const moves = {A:["1.4.2.a","10.3.2.b"], B:["1.4.2.a","1.4.2.b"], D:["2.1.2.a","4.1.2.a"]};
const strongerEffects = {"10.2.2.a":-80, "3.2.1.a":80, "2.1.2.a":80, "8.2.1.a":80};
function taxonomyPositions(ids) {
  const positions = new Map();
  let offset = 0;
  items.WIDTHS.forEach((width, domain) => {
    ids.slice(offset, offset + width).forEach((id, slot) => {
      assert.ok(id.startsWith((domain + 1) + "."));
      positions.set(id, [domain, slot]);
    });
    offset += width;
  });
  assert.equal(ids.length, offset);
  assert.equal(positions.size, offset);
  return positions;
}

function actions(ids, strengthened) {
  const positions = taxonomyPositions(ids);

  function action(effects) {
    const domains = Array(10).fill(null);
    const groups = items.WIDTHS.map(width => Array(width).fill(null));
    for (const [id, effect] of Object.entries(effects)) {
      const [domain, slot] = positions.get(id);
      groups[domain][slot] = domains[domain] = effect;
    }
    return {domains, items: groups};
  }

  return Object.entries(specs).map(([name, base]) => {
    const old = Object.fromEntries(Object.entries(base).map(([id, score]) =>
      [id, strengthened ? strongerEffects[id] ?? score : score]));
    const revised = {...old};
    if (moves[name]) {
      const [from, to] = moves[name];
      assert.ok(Object.hasOwn(revised, from) && !Object.hasOwn(revised, to));
      revised[to] = revised[from];
      delete revised[from];
    }
    assert.deepEqual(Object.values(old).sort(), Object.values(revised).sort());
    return {name, effects:old, remapped:revised, old:action(old), revised:action(revised)};
  });
}

const EPS = 1e-9;
const sign = x => Math.abs(x) <= EPS ? 0 : Math.sign(x);
const rounded = x => +x.toFixed(6);
const mean = xs => xs.reduce((total, x) => total + x, 0) / xs.length;

function compare(publics, tests, positions) {
  const pairs = {};
  const perAction = Object.fromEntries(tests.map(({name}) => [name, {
    changed:0, oppositeSign:0, zeroToNonzero:0, nonzeroToZero:0, sharedChanged:0,
    maxDelta:0, old:[], revised:[]
  }]));
  let topChanged = 0, orderChanged = 0, strictReversal = 0;
  let example = null, firstReversal = null, largest = null;
  publics.forEach((pub, index) => {
    const old = [], revised = [];
    for (const {name, old:before, revised:after} of tests) {
      const a = items.compare(pub, before);
      const b = items.compare(pub, after);
      const out = perAction[name];
      const delta = Math.abs(b.alignment - a.alignment);
      const x = sign(a.alignment);
      const y = sign(b.alignment);
      old.push(a.alignment);
      revised.push(b.alignment);
      out.old.push(a.alignment);
      out.revised.push(b.alignment);
      out.changed += Number(delta > EPS);
      out.oppositeSign += Number(x * y === -1);
      out.zeroToNonzero += Number(x === 0 && y !== 0);
      out.nonzeroToZero += Number(x !== 0 && y === 0);
      out.sharedChanged += Number(a.shared !== b.shared);
      out.maxDelta = Math.max(delta, out.maxDelta);
      if (!moves[name]) assert.equal(delta, 0);
    }
    const top = values => tests.filter((_, i) => !sign(values[i] - Math.max(...values))).map(x => x.name);
    const oldTop = top(old);
    const revisedTop = top(revised);
    const changedTop = oldTop.join() !== revisedTop.join();
    topChanged += Number(changedTop);
    let changed = false, reversed = false;
    old.forEach((x, i) => {
      for (let j = i + 1; j < old.length; j++) {
        const prev = sign(x - old[j]);
        const next = sign(revised[i] - revised[j]);
        const pair = pairs[tests[i].name + tests[j].name] ??= {reversed:0, tieChanged:0};
        if (prev !== next) {
          changed = true;
          if (prev * next === -1) {
            pair.reversed++;
            reversed = true;
          } else {
            pair.tieChanged++;
          }
        }
      }
    });
    orderChanged += Number(changed);
    strictReversal += Number(reversed);
    const shift = Math.max(...revised.map((value, i) => Math.abs(value - old[i])));
    const detail = () => {
      const value = id => {
        const [domain, slot] = positions.get(id);
        return pub[domain][slot];
      };
      const byAction = (values, key) => Object.fromEntries(tests.map((t, i) => [
        t.name, {alignment:rounded(values[i]), shared:items.compare(pub, t[key]).shared}
      ]));
      return {draw:index + 1, old:byAction(old, "old"), revised:byAction(revised, "revised"),
        oldTop, revisedTop, values:Object.fromEntries(tests.map(t => [t.name,
          Object.fromEntries([...new Set([...Object.keys(t.effects), ...Object.keys(t.remapped)])]
            .map(id => [id, value(id) === null ? null : rounded(value(id))]))]))};
    };
    if (changedTop && !example) example = detail();
    if (reversed && !firstReversal) firstReversal = detail();
    if (!largest || shift > largest.delta) largest = {delta:shift, ...detail()};
  });
  for (const [name, out] of Object.entries(perAction)) {
    const {old, revised, ...counts} = out;
    perAction[name] = {...counts, maxDelta:rounded(counts.maxDelta), oldMean:rounded(mean(old)),
      revisedMean:rounded(mean(revised)), meanAbsDelta:rounded(mean(old.map((x, i) => Math.abs(x-revised[i]))))};
  }
  return {draws:publics.length, orderChanged, strictReversal, topChanged, pairs, perAction,
    example, firstReversal, largest};
}

if (require.main === module) {
  const {rows, ids, groups} = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
  const positions = taxonomyPositions(ids);
  const baseline = actions(ids, false), strengthened = actions(ids, true);
  for (const [size, draws] of Object.entries(groups)) {
    const publics = draws.map(draw => aggregateProfiles(draw.map(index => rows[index]), items.VERSION).items);
    console.log(JSON.stringify({size, originalCases:compare(publics, baseline, positions),
      strengthenedCases:compare(publics, strengthened, positions)}));
  }
}

module.exports = {actions};
