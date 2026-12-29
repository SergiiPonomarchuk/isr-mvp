// Offline checks for the saved aggregate tables. Run after generating both reports.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const a = JSON.parse(fs.readFileSync("seq_audit_results.json", "utf8"));
const md = fs.readFileSync("seq_audit_summary.md", "utf8");
assert.equal(a.verified, 9150);
assert.equal(a.runs.length, 640);
assert.equal(a.diagnostics.length, 12);
assert.equal(a.baseline.at(-1).M2_leak, 13306);
assert.equal(a.baseline.at(-1).M4_pure, 28906);
assert.equal(a.baseline.at(-1).SEQ_res, 28337);
assert.equal(a.population.premiumPct, 54.959);
const tableRow = (cells) => "| " + cells.join(" | ") + " |";
const columns = [
  "id",
  "N",
  "M0",
  "M1",
  "M2",
  "M3",
  "M4_v03",
  "M4_pure",
  "SEQ_res",
  "M2_leak",
];
for (const r of a.baseline)
  assert(md.includes(tableRow(columns.map((k) => r[k]))));
for (const r of a.runs) {
  assert(r.N >= r.D && r.D >= r.DG && r.DG >= r.core);
  assert.equal(r.final, r.core + r.B);
  assert(r.final <= r.N);
  assert.equal(r.final, r.SEQ_res + r.gain - r.lost);
  assert.equal(r.gain, r.work + r.property + r.semanticOnly + r.kin);
  assert.equal(r.semanticOnly + r.leak + r.equalZ, 0);
  if (r.id === 21 || r.id === 90) assert.equal(r.D, 9150);
  if (r.id === 90) assert(r.DG === 9150 && r.SEQ_res === 9150);
  if (r.rule === "+X_thresh") assert.equal(r.B, 0);
  if (r.id !== "Total") continue;
  const rows = a.runs.filter(
    (x) =>
      x.id !== "Total" &&
      ["k", "reference", "z0", "variant", "rule"].every((k) => x[k] === r[k]),
  );
  assert.equal(new Set(rows.map((x) => x.id)).size, 9);
  for (const key of Object.keys(r).slice(6, -1))
    assert.equal(
      r[key],
      rows.reduce((sum, x) => sum + x[key], 0),
    );
  assert.equal(r.maxX, Math.max(...rows.map((x) => x.maxX)));
}
for (const r of a.runs.filter(
  (x) => x.variant === "SEQ-A" && x.rule === "+X_thresh",
)) {
  const rows = a.runs.filter((x) =>
    ["k", "reference", "z0", "id"].every((k) => r[k] === x[k]),
  );
  assert.equal(rows.length, 4);
  assert(rows[2].core <= r.core);
  assert(
    md.includes(
      tableRow([r.k, r.reference, r.z0, ...rows.map((x) => x.final)]),
    ),
  );
}
console.log("Verified 640 funnel rows and 160 sensitivity rows.");
