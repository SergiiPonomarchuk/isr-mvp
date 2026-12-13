"use strict";

const {rows, ids, groups} = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
const items = require("../functions/contribution-items");
const {aggregateProfiles} = require("../functions/contribution-offline");
const {cases} = require("../specs/tasks/Contribution-assessment-benchmark-fixtures/review.json");

const actions = cases.filter(test => test.effects.length).map(test => {
  const domains = Array(10).fill(null);
  const groups = items.WIDTHS.map(width => Array(width).fill(null));
  for (const effect of test.effects) {
    const domain = Number(effect.item.split(".")[0]) - 1;
    const index = ids.filter(id => id.startsWith((domain + 1) + ".")).indexOf(effect.item);
    if (index < 0) throw Error("unknown benchmark item");
    groups[domain][index] = domains[domain] = effect.example_score;
  }
  return {domains, items: groups, id: test.case_id};
});

for (const [size, draws] of Object.entries(groups)) {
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
