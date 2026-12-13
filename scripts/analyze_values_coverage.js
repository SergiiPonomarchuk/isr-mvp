"use strict";

const {rows, ids, groups, broader} = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
const items = require("../functions/contribution-items");
const {aggregateProfiles} = require("../functions/contribution-offline");
const {cases} = require("../specs/tasks/Contribution-assessment-benchmark-fixtures/review.json");

// Synthetic sensitivity probes. Scores are illustrative and have no approval status.
const probes = [
  ["Remote-only consultations", {"10.3.2.a":70, "10.2.2.a":-60, "1.1.2.a":40, "1.4.2.a":-30}],
  ["Public incident register", {"8.2.1.a":80, "10.1.1.a":-70, "3.2.1.a":40, "5.2.1.a":-30}],
  ["Emergency housing with mandatory curfew", {"4.3.1.a":90, "1.3.1.a":-50, "3.1.1.a":60, "1.1.1.a":-40}],
  ["School traffic exclusion zone", {"7.1.1.a":80, "1.4.2.a":-45, "7.2.1.a":60, "1.1.1.a":-25}],
  ["Restorative justice with private hearings", {"5.2.1.a":80, "8.2.1.a":-40, "5.1.1.a":50, "10.1.1.a":60}],
  ["Single-faith civic ceremony", {"9.2.1.a":65, "2.1.2.a":-55, "9.1.1.a":45, "6.2.1.a":-35}],
  ["Binding neighborhood referendum", {"1.2.2.a":70, "8.1.1.a":-35, "8.2.2.a":45, "7.1.2.a":-30}],
  ["Centralized moderation of threats", {"3.1.1.a":65, "6.2.1.a":-45, "10.3.1.a":-60, "3.2.1.a":40}],
  ["Rationed water for future supply", {"7.3.1.a":80, "1.1.1.a":-45, "7.2.2.a":70, "8.3.2.a":55}],
  ["Performance bonuses funded by reducing universal benefits", {"4.2.1.a":80, "4.1.2.a":-55, "1.3.2.a":45, "4.3.1.a":-70}]
];

function makeAction(test) {
  const domains = Array(10).fill(null);
  const groups = items.WIDTHS.map(width => Array(width).fill(null));
  for (const effect of test.effects) {
    const domain = Number(effect.item.split(".")[0]) - 1;
    const index = ids.filter(id => id.startsWith((domain + 1) + ".")).indexOf(effect.item);
    if (index < 0) throw Error("unknown benchmark item");
    groups[domain][index] = domains[domain] = effect.example_score;
  }
  return {domains, items: groups, id: test.case_id};
}

const actions = cases.filter(test => test.effects.length).map(makeAction);
const expanded = probes.map(([case_id, scores]) => makeAction({
  case_id, effects: Object.entries(scores).map(([item, example_score]) => ({item, example_score}))
}));

function summarize(publics, tests) {
  const shared = [0, 0, 0, 0, 0];
  let flips = 0;
  let meanDeviation = 0;
  for (const test of tests) {
    const values = publics.map(pub => {
      const result = items.compare(pub, test);
      shared[result.shared]++;
      return result.alignment;
    });
    if (Math.min(...values) < 0 && Math.max(...values) > 0) flips++;
    const mean = values.reduce((a,b) => a+b, 0) / values.length;
    meanDeviation += Math.sqrt(values.reduce((sum,x) => sum + (x-mean)**2, 0) / values.length);
  }
  return {shared, flips, meanSD: +(meanDeviation/tests.length).toFixed(3)};
}

for (const [size, draws] of Object.entries(groups)) {
  if (broader) {
    const publics = draws.map(draw => aggregateProfiles(draw.map(i => rows[i]), items.VERSION).items);
    console.log(JSON.stringify({size, original: summarize(publics, actions), probes: summarize(publics, expanded)}));
    continue;
  }
  const coverage = [];
  const shared = [0, 0, 0];
  const alignments = actions.map(() => []);
  for (const draw of draws) {
    const pub = aggregateProfiles(draw.map(index => rows[index]), items.VERSION);
    coverage.push(pub.items.flat().filter(value => value !== null).length);
    actions.forEach((action, index) => {
      const result = items.compare(pub.items, action);
      shared[result.shared]++;
      alignments[index].push(result.alignment);
    });
  }
  const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
  const spread = alignments.map(values => Math.max(...values) - Math.min(...values));
  const h6 = alignments[actions.findIndex(action => action.id === "H6")];
  console.log(JSON.stringify({size, draws: draws.length, known: mean(coverage), min: Math.min(...coverage),
    max: Math.max(...coverage), shared, varyingCases: spread.filter(x => x > 1e-8).length,
    h6: [Math.min(...h6), mean(h6), Math.max(...h6)]}));
}
