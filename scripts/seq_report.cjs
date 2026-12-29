// Render the aggregate report from the independently reusable JSON.
const fs = require("fs");
const a = JSON.parse(fs.readFileSync("seq_audit_results.json", "utf8"));
const lines = [];
const add = (...xs) => lines.push(...xs, "");
function table(headers, rows) {
  lines.push(
    "| " + headers.join(" | ") + " |",
    "|:---|" + "---:|".repeat(headers.length - 1),
  );
  for (const row of rows)
    lines.push("| " + row.map((x) => x ?? "—").join(" | ") + " |");
  lines.push("");
}
add(
  "# Sequential ISR relevance audit · CS2Italy 2027",
  "Nine scenarios × 9,150 synthetic profiles. Totals count memberships across scenarios. Primary settings use μ + 3σ, city z₀ = 1.5 and z cap 3.5. All five v03 checks passed.",
  "**At the primary settings**, 35,965 pairs pass D and 28,906 pass geography. Weighted SEQ-A retains 18,077. Strict SEQ-B retains 2,692 with city calibration or 1,591 with survivor calibration. These are routing counts. The benchmark supplies no ground truth for affectedness.",
  "**Kinship alone never reaches 0.15.** The largest observed capped increment is 0.05. Accepting every relative increases the city-calibrated A and B totals to 40,783 and 15,192. In ID 44 the corresponding under-65 counts are 3,938 and 1,371 (302 for survivor-calibrated B). These are possible caregiver ties. The graph does not verify caregiving.",
  "## Baselines and role bleed",
  "M4_v03 applies calibrated scoring and restricted social expansion after historical pruning. M4_pure stops at D∩G. M3 thresholds weighted D and home G. SEQ_res instead uses D and a fixed 3σ home gate. ID 90 passes both registry gates.",
);
const keys = [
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
table(
  keys,
  a.baseline.map((r) => keys.map((k) => r[k])),
);
add(
  "A leak means D = 0 and no incoming eligible one-hop link from any D-positive profile. Neutral scenarios have no role restriction and contribute zero. M2 has 13,306 such admissions. All sequential configurations have zero by construction. For example, minors connected to eligible adults are excluded from this leak count even if admitted by M2 directly.",
  "## Primary funnels",
  "B counts only new relatives. The threshold rule adds zero throughout, so its final count equals Core A. The last two columns give the all-links expansion and union. Pool moments are recomputed inside each gate.",
);
const select = (k, ref, z, v, rule) =>
  a.runs.filter(
    (r) =>
      r.k === k &&
      r.reference === ref &&
      r.z0 === z &&
      r.variant === v &&
      r.rule === rule,
  );
const combos = [
  ["SEQ-A", "city"],
  ["SEQ-A", "pool"],
  ["SEQ-B", "city"],
  ["SEQ-B", "pool"],
];
for (const [v, ref] of combos) {
  add("### " + v + " · " + ref);
  const all = select(3, ref, 1.5, v, "+X_all"),
    th = select(3, ref, 1.5, v, "+X_thresh");
  table(
    [
      "ID",
      "N",
      "D",
      "D∩G",
      "Core A",
      "B thresh",
      "Final thresh",
      "B all",
      "Final all",
    ],
    all.map((r, i) => [
      r.id,
      r.N,
      r.D,
      r.DG,
      r.core,
      th[i].B,
      th[i].final,
      r.B,
      r.final,
    ]),
  );
}
add(
  "## Gains beyond the home registry",
  "Gains are set differences. For new core members the nearest qualifying non-home anchor determines attribution. New relatives outside the registry count once as X. No direct member can cross the geographic gate by semantics alone, and ID 90 already has everyone in SEQ_res. S boost separately counts core scores that would fall below 0.15 without S. Loss counts registry members absent from the final public. Final = registry + gains − losses.",
  "The primary A core gains 184 workplace and 42 property memberships. Of 505 S boosts, 494 are global and 11 belong to ID 21. The strict filter also rejects otherwise high-scoring stakeholders.",
);
for (const [v, ref] of combos) {
  add("### " + v + " · " + ref);
  table(
    [
      "ID",
      "X rule",
      "Gain",
      "Work",
      "Property",
      "S only",
      "X",
      "Loss",
      "S boost",
      "44 under 65",
      "Leaks",
    ],
    ["+X_thresh", "+X_all"].flatMap((rule) =>
      select(3, ref, 1.5, v, rule).map((r) => [
        r.id,
        rule,
        r.gain,
        r.work,
        r.property,
        r.semanticOnly,
        r.kin,
        r.lost,
        r.boosted,
        r.under65Kin,
        r.leak,
      ]),
    ),
  );
}
add(
  "## Cosine evaluations",
  "Counts are per run. Each spatial pass reuses its survivor cosines for both variants, both reference populations and all cutoffs. The city reference uses moments cached from M2. Without those moments, estimating a new city baseline requires all 82,350 pairs. Pool calibration needs only survivors. Savings measure cosine calls, not elapsed time.",
);
table(
  ["ID", "Flat", "3σ", "Saved", "Saved %", "2σ", "Saved", "Saved %"],
  a.load
    .filter((r) => r.k === 3)
    .map((r) => {
      const t = a.load.find((x) => x.id === r.id && x.k === 2);
      return [
        r.id,
        r.flat,
        r.sequential,
        r.saved,
        r.savedPct,
        t.sequential,
        t.saved,
        t.savedPct,
      ];
    }),
);
add(
  "## Semantic enrichment and verbosity",
  "Rank by descending raw cosine, breaking ties by ascending numeric profile ID. U denotes unemployed in the first occupation. Length is the character count of the exact t1 embedding input. Δ compares the unemployed median to the entire same pool. Lift divides top-25 prevalence by pool prevalence. A dash indicates no unemployed comparison group.",
  "At 3σ the city-wide +54.96% gap shrinks to −0.49% for ID 44 and +1.02% for ID 82. Unemployed profiles still account for 25/25 and 10/25 top matches respectively. ID 86 excludes unemployed profiles. ID 90 retains the full population. These associations cannot isolate a causal length effect.",
);
table(
  [
    "ID",
    "Gate",
    "Pool",
    "U",
    "Median",
    "U median",
    "Δ %",
    "Top U",
    "Top median",
    "U lift",
    "Tie at 25",
  ],
  a.diagnostics.map((r) => [
    r.id,
    r.gate,
    r.pool.n,
    r.pool.unemployed,
    r.pool.median,
    r.pool.unemployedMedian,
    r.pool.premiumPct,
    r.head.unemployed,
    r.head.median,
    r.unemployedLift,
    r.boundaryTie ? "yes" : "no",
  ]),
);
add(
  "Most frequent tags in the top 25 appear below with counts and enrichment over the same pool. Tags can overlap. JSON gives up to five per category.",
);
const tag = (t) =>
  t.length
    ? t
        .slice(0, 2)
        .map((x) => x.label + " (" + x.n + ", " + x.lift + "×)")
        .join(" · ")
    : "—";
table(
  ["ID", "Gate", "Job", "Activity", "Specialization"],
  a.diagnostics.map((r) => [
    r.id,
    r.gate,
    tag(r.jobs),
    tag(r.activities),
    tag(r.specializations),
  ]),
);
add(
  "## Sensitivity",
  "Columns give final membership. Thresholded totals also equal core size. The fixed home comparator remains at 3σ throughout. JSON includes all funnel and recovery fields for each row.",
);
function sensitivity(id) {
  const rows = [];
  for (const k of [3, 2])
    for (const ref of ["city", "pool"])
      for (const z of [0.5, 1, 1.5, 2]) {
        const row = [k, ref, z];
        for (const v of ["SEQ-A", "SEQ-B"])
          for (const rule of ["+X_thresh", "+X_all"])
            row.push(select(k, ref, z, v, rule).find((r) => r.id === id).final);
        rows.push(row);
      }
  table(
    ["σ multiple", "Reference", "z₀", "A thresh", "A all", "B thresh", "B all"],
    rows,
  );
}
for (const id of ["Total", ...a.baseline.slice(0, -1).map((r) => r.id)]) {
  add("### " + (id === "Total" ? "Nine-scenario total" : "ID " + id));
  sensitivity(id);
}
add(
  "## Reproduction notes",
  "Frozen export " +
    a.snapshot +
    " · age date " +
    a.date +
    " · engine and pilot bundles " +
    a.engine +
    ". All 9,150 gemini-embedding-001 profile vectors have 768 dimensions. All reconstructed text SHA-256 hashes matched. No new embeddings or API calls.",
  "M0 uses the original engine. M1–M4_v03 use the corrected predicates, excluding child, toddler and unemployed placeholder jobs from employment and normalizing -in-low to -in-law. M2 and historical M4 add the tie increment to recipient direct relevance subject to the supplier ceiling. Sequential X uses only min(supplier score, wX × tie) on each outgoing edge, without stacking. X all includes zero-weight eligible links, deduplicates recipients and never recurses.",
  "Neutral D for 21 and 90 renormalizes G, S and X proportionally. ID 90 bypasses spatial exclusion and retains the original weighted G in scoring. S_cal = clip((z − z₀)/(3.5 − z₀), 0, 1), using population SD. SEQ-A thresholds weighted D + G + S at 0.15. SEQ-B also requires positive S_cal when S is weighted. No z equals a tested cutoff exactly.",
  "From the repository root with dependencies available, run `node scripts/seq_audit.cjs` followed by `node scripts/seq_report.cjs`. The pinned commit must be present locally.",
);
fs.writeFileSync("seq_audit_summary.md", lines.join("\n"));
