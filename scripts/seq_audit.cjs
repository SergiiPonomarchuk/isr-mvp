const fs = require("fs"),
  rl = require("readline"),
  cp = require("child_process");
const src = (p) =>
  cp.execFileSync("git", ["show", "2b863dbe:" + p], {
    encoding: "utf8",
    maxBuffer: 20e6,
  });
const data = (p) => JSON.parse(src(p));
function loader() {
  const cache = {};
  function get(k) {
    if (!k.startsWith("./")) return require(k);
    if (cache[k]) return cache[k];
    let s = src("functions/" + k.slice(2) + ".js");
    let m = { exports: {} };
    new Function("module", "exports", "require", s)(m, m.exports, get);
    return (cache[k] = m.exports);
  }
  return get;
}
const base = loader(),
  E = base("./mr1-engine"),
  M = base("./multi-reference"),
  I = base("./isr"),
  G = base("./geo");

const cases = [1, 21, 32, 44, 86, 82, 90, 98, 51, 97].map((id, j) => {
  const n = j + 1,
    rec = data(
      "specs/tasks/M3-evaluation/pilot-20261117-" +
        (n <= 2 ? "grounding" : "aligned") +
        "/D1-" +
        String(n).padStart(2, "0") +
        (n === 1 ? "-live" : "") +
        ".json",
    );
  return { id, b: rec.bundle, loc: rec.input.location };
});
async function run() {
  const users = [],
    V = new Map();
  for (const f of ["users", "user_vectors"]) {
    for await (const l of rl.createInterface({
      input: fs.createReadStream(
        "A:/ISR/mvp/dbbackup/d1-20261114-123138/" + f + ".jsonl",
      ),
    })) {
      let { data: d, path } = JSON.parse(l);
      if (!/^\d+$/.test(path.split("/").pop())) continue;
      if (f === "users") {
        const {
          uid,
          post,
          skills,
          geography,
          birthDate,
          socialRelations,
          features,
        } = d;
        users.push({
          uid,
          post,
          skills,
          geography,
          birthDate,
          socialRelations,
          features,
        });
      } else {
        d.profile_vector = d.profile_vector.values;
        if (
          d.profile_vector.length !== 768 ||
          d.embedding_model !== "gemini-embedding-001"
        )
          throw Error("vectors");
        V.set(d.uid, d);
      }
    }
  }

  if (users.length !== 9150 || V.size !== 9150) throw Error("size");

  const assert = require("assert"),
    date = "2026-11-14",
    N = users.length,
    T = 0.15;
  users.sort((a, b) => a.uid - b.uid);
  const fixed = users.map((u) => ({
    ...u,
    socialRelations: u.socialRelations.map((r) => ({
      ...r,
      type: r.type.replace("-in-low", "-in-law"),
    })),
  }));
  const links = (us) =>
    Object.fromEntries(us.map((u) => [u.uid, E.eligibleLinks(u)]));
  const clean = (v) =>
      String(v ?? "")
        .trim()
        .replace(/\s+/gu, " "),
    item = (v) => clean(v).replace(/[ .;]+$/, "");
  const line = (k, a, sep = "; ") => {
    let t = a.map(item).filter(Boolean).join(sep);
    return t ? k + ": " + t + "." : "";
  };
  function t1(u) {
    let p = u.post[0],
      a = u.skills;
    return [
      line("Occupation", [p.job, p.department], ", "),
      line(
        "Education",
        a
          .filter((s) => s.type === "education")
          .map((s) =>
            [clean(s.educationLevel), clean(s.specialization)]
              .filter(Boolean)
              .join(" in "),
          ),
      ),
      line(
        "Experience",
        a
          .filter((s) => s.type === "work experience")
          .map((s) => {
            let r = clean(s.name),
              f = clean(s.specialization);
            return [r && f ? r + " (" + f + ")" : r || f, clean(s.comment)]
              .filter(Boolean)
              .join(": ");
          }),
      ),
      line(
        "Activities",
        [
          ...new Set(
            a.filter((s) => s.type === "activity").map((s) => clean(s.name)),
          ),
        ],
        ", ",
      ),
    ]
      .filter(Boolean)
      .join("\n");
  }
  let verified = 0;
  for (let u of users) {
    const t = t1(u);
    u.len = Array.from(t).length;
    if (
      require("crypto").createHash("sha256").update(t).digest("hex") ===
      V.get(u.uid).embedding_text_sha256.profile
    )
      verified++;
  }
  console.log("verified", verified);
  assert.equal(verified, N);
  const orig = links(users),
    out = links(fixed);
  const idx = new Map(users.map((u, i) => [String(u.uid), i])),
    ages = users.map((u) => I.ageInYears(u.birthDate, date));
  const acts = (u) =>
    u.skills.filter((s) => s.type === "activity").map((s) => s.name);
  const music = (s) =>
    /\b(music\w*|choir\w*|arts?|singing|choral|orchestra\w*|guitar|piano|violin)\b/i.test(
      s,
    ) && !/martial arts/i.test(s);
  const count = (us, fn) => {
    let c = new Map();
    for (let u of us)
      for (let x of new Set(fn(u).filter(Boolean)))
        c.set(x, (c.get(x) || 0) + 1);
    return c;
  };
  const kinds = [
    (u) => u.post.map((p) => p.job),
    acts,
    (u) => u.skills.map((s) => s.specialization),
  ];
  const usersWithMusic = users.some((u) => acts(u).some(music));
  const homes = users.map((u) => u.geography.find((g) => g.type === "home"));
  const pct = (k, n = N) => +((100 * k) / n).toFixed(3);
  const results = [],
    contexts = [];
  for (const { id, b, loc } of cases) {
    if (id === 51) {
      assert(!b);
      continue;
    }
    const { mu, sigma, refs, relevance } = b.model;
    assert(refs.length === 1 && refs[0].alpha === 1);
    const ref = refs[0],
      v = b.aspects[ref.aspect_id].vector;
    assert.equal(v.length, 768);
    const raw = users.map((u) => E.evaluate(u, V.get(u.uid), b, loc, date));
    const m0 = M.cohorts(b.model, raw, orig);
    const s = raw.map((r) => r.aspects[ref.id].S);
    assert(Math.min(...s) > 0);
    const avg = s.reduce((x, y) => x + y, 0) / N,
      std = Math.sqrt(s.reduce((x, y) => x + (y - avg) ** 2, 0) / N),
      z = s.map((x) => (x - avg) / std);
    const neutral = [21, 90].includes(id),
      w = neutral
        ? {
            D: 0,
            G: relevance.G / (1 - relevance.D),
            S: relevance.S / (1 - relevance.D),
            X: relevance.X / (1 - relevance.D),
          }
        : relevance;
    const hd = homes.map((h) => G.haversineDistance(loc, h.geo)),
      building = homes[hd.indexOf(Math.min(...hd))].building;

    const d = fixed.map(
      (u, i) =>
        +{
          1: homes[i].building === building && ages[i] >= 14,
          21: false,
          32:
            ages[i] <= 12 ||
            u.socialRelations.some(
              (r) =>
                ["son", "daughter"].includes(r.type) &&
                ages[idx.get(String(r.relative))] <= 12,
            ),
          44: ages[i] >= 65,
          86: u.post.some(
            (p) =>
              !["child", "toddler", "unemployed"].includes(p.job) &&
              p.place === "Argo Industry",
          ),
          82: ages[i] >= 14 && (!usersWithMusic || acts(u).some(music)),
          90: false,
          98: ages[i] >= 18 && u.geography.some((g) => g.type === "property"),
          97: ages[i] >= 18,
        }[id],
    );
    const dist = users.map((u) => G.nearestAnchorDistance(u.geography, loc));
    const ok = dist.map(
      (x, i) => (neutral || d[i] > 0) && (w.G < 0.1 || x <= mu + 3 * sigma),
    );
    const gg = raw.map((r, i) => w.D * d[i] + w.G * r.aspects[ref.id].G);
    const home = hd.map((x, i) => w.D * d[i] + w.G * G.gScore(x, mu, sigma));
    const m3 = home.map((x) => x >= T);
    const model = {
      ...b.model,
      relevance: w,
      refs: [{ ...ref, relevance: w }],
    };
    const people = raw.map((r, i) => ({
      ...r,
      aspects: { [ref.id]: { ...r.aspects[ref.id], D: d[i] } },
    }));
    const m1 = M.cohorts(model, people, out);
    function calibrated(z0, prune = false) {
      const a = new Set(),
        bset = new Set();
      const R = gg.map((x, i) =>
        prune && !ok[i]
          ? -1
          : x + w.S * Math.max(0, Math.min(1, (z[i] - z0) / 2)),
      );
      R.forEach((r, i) => {
        if (r >= T) a.add(i);
      });
      for (let h of a)
        for (const [key, tie] of Object.entries(out[users[h].uid])) {
          const i = idx.get(key),
            inc = w.X * tie;
          if (R[i] < 0 || a.has(i) || inc <= 0) continue;
          const r = R[i] + inc;
          if (r >= T && r <= R[h] + 1e-12) bset.add(i);
        }
      return { a, b: bset, m: new Set([...a, ...bset]) };
    }
    const m2 = calibrated(1.5),
      m4 = calibrated(1.5, true);
    const check = M.cohorts(
      model,
      people.map((r, i) => ({
        ...r,
        aspects: {
          [ref.id]: {
            ...r.aspects[ref.id],
            S: Math.max(0, Math.min(1, (z[i] - 1.5) / 2)),
          },
        },
      })),
      out,
    );
    const test = check.members.filter((r) => r.R >= T);
    assert(
      test.length === m2.m.size && test.every((r) => m2.m.has(idx.get(r.uid))),
    );
    assert(
      [...m4.m].every((i) => m2.m.has(i)) &&
        m3.every((x, i) => !x || m2.a.has(i)),
    );

    const baseline = {
      M0: m0.members.length,
      M1: m1.members.length,
      M2: m2.m.size,
      M3: m3.filter(Boolean).length,
      M4_v03: m4.m.size,
    };
    results.push(baseline);
    contexts.push({
      id,
      baseline,
      mu,
      sigma,
      w,
      neutral,
      v,
      loc,
      s,
      avg,
      std,
      d,
      dist,
      hd,
      m2,
    });
  }
  const sum = (rows) =>
    Object.fromEntries(
      Object.keys(rows[0]).map((k) => [
        k,
        rows.reduce((acc, r) => acc + r[k], 0),
      ]),
    );
  const totals = sum(results);
  console.log(totals);
  assert.deepStrictEqual(totals, {
    M0: 82350,
    M1: 69233,
    M2: 42146,
    M3: 39075,
    M4_v03: 18183,
  });

  // One directed hop, using exactly the corrected MR1 relationship map.
  const edges = users.map((u) =>
    Object.entries(out[u.uid]).map(([key, tie]) => {
      const i = idx.get(key);
      assert(Number.isInteger(i));
      return [i, tie];
    }),
  );
  const universe = users.map((_, i) => i);
  const median = (a) => {
    a.sort((x, y) => x - y);
    return a.length
      ? (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2
      : null;
  };
  const round = (x) => Number(x.toFixed(3));
  function describe(group) {
    const unemployed = group.filter(
      (i) => users[i].post[0].job === "unemployed",
    );
    const med = median(group.map((i) => users[i].len)),
      um = median(unemployed.map((i) => users[i].len));
    return {
      n: group.length,
      unemployed: unemployed.length,
      median: med,
      unemployedMedian: um,
      premiumPct: um === null ? null : round(100 * (um / med - 1)),
      skills: group.filter((i) => users[i].skills.length).length,
    };
  }
  function tail(group, s) {
    const rank = group.slice().sort((i, j) => s[j] - s[i] || i - j);
    const top = rank.slice(0, 25),
      pool = describe(group),
      head = describe(top);
    const features = kinds.map((fn) => {
      const freq = count(
        group.map((i) => users[i]),
        fn,
      );
      return [
        ...count(
          top.map((i) => users[i]),
          fn,
        ),
      ]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "en"))
        .slice(0, 5)
        .map(([label, n]) => ({
          label,
          n,
          pool: freq.get(label),
          lift: round((n * group.length) / (25 * freq.get(label))),
        }));
    });
    return {
      pool,
      head,
      unemployedLift: pool.unemployed
        ? round((head.unemployed * pool.n) / (25 * pool.unemployed))
        : null,
      cutoff: s[rank[24]],
      boundaryTie: s[rank[24]] === s[rank[25]],
      jobs: features[0],
      activities: features[1],
      specializations: features[2],
    };
  }
  const order = [1, 21, 32, 86, 44, 82, 98, 97, 90];
  const audit = {
    snapshot: "d1-20261114-123138",
    engine: srcCommit(),
    date,
    verified,
    dimensions: 768,
    model: "gemini-embedding-001",
    population: describe(universe),
    baseline: [],
    diagnostics: [],
    runs: [],
    load: [],
  };
  function srcCommit() {
    return cp
      .execFileSync("git", ["rev-parse", "2b863dbe"], { encoding: "utf8" })
      .trim();
  }
  for (const scenario of order) {
    const {
      id,
      baseline,
      mu,
      sigma,
      w,
      neutral,
      v,
      loc,
      s,
      avg,
      std,
      d,
      dist,
      hd,
      m2,
    } = contexts.find((c) => c.id === scenario);
    const D = universe.filter((i) => neutral || d[i] > 0);
    const registry = new Set(
      D.filter((i) => id === 90 || hd[i] <= mu + 3 * sigma),
    );
    const related = new Set();
    for (const i of D) for (const [j] of edges[i]) related.add(j);
    const leak = (members) =>
      neutral ? 0 : [...members].filter((i) => !d[i] && !related.has(i)).length;
    const row = {
      id,
      N,
      ...baseline,
      D: D.length,
      SEQ_res: registry.size,
      M2_leak: leak(m2.m),
    };
    audit.baseline.push(row);
    if ([86, 44, 82, 90].includes(id))
      audit.diagnostics.push({ id, gate: "city", ...tail(universe, s) });
    for (const k of [3, 2]) {
      const eligible = D.filter((i) => id === 90 || dist[i] <= mu + k * sigma);
      if (k === 3) row.M4_pure = eligible.length;
      // Recompute cosines only for survivors. Share this pass across all z/variant choices.
      const scores = [],
        baseScore = [],
        anchor = [];
      for (const i of eligible) {
        scores[i] = Math.max(
          0,
          I.cosine(V.get(users[i].uid).profile_vector, v),
        );
        assert.equal(scores[i], s[i]);
        const nearest = G.nearestAnchor(users[i].geography, loc);
        baseScore[i] =
          w.D * d[i] +
          w.G * (nearest ? G.gScore(nearest.distance, mu, sigma) : 0);
        anchor[i] = nearest?.type;
      }
      const mean =
        eligible.reduce((a, i) => a + scores[i], 0) / eligible.length;
      const sd = Math.sqrt(
        eligible.reduce((a, i) => a + (scores[i] - mean) ** 2, 0) /
          eligible.length,
      );
      assert(sd > 0);
      audit.load.push({
        id,
        k,
        flat: N,
        sequential: eligible.length,
        saved: N - eligible.length,
        savedPct: pct(N - eligible.length),
        mu,
        sigma,
        w,
        cityMean: avg,
        citySD: std,
        poolMean: mean,
        poolSD: sd,
      });
      if ([86, 44, 82, 90].includes(id))
        audit.diagnostics.push({ id, gate: k, ...tail(eligible, scores) });
      for (const reference of ["city", "pool"])
        for (const z0 of [1.5, 0.5, 1, 2])
          for (const variant of ["SEQ-A", "SEQ-B"]) {
            const core = new Map();
            let boosted = 0,
              equalZ = 0;
            for (const i of eligible) {
              const z =
                reference === "city"
                  ? (scores[i] - avg) / std
                  : (scores[i] - mean) / sd;
              const cal = Math.max(0, Math.min(1, (z - z0) / (3.5 - z0)));
              if (z === z0) equalZ++;
              if (variant === "SEQ-B" && w.S > 0 && cal <= 0) continue;
              const R = baseScore[i] + w.S * cal;
              if (R >= T) {
                core.set(i, R);
                if (baseScore[i] < T) boosted++;
              }
            }
            const all = new Set(),
              thresh = new Set();
            let maxX = 0;
            for (const [h, R] of core)
              for (const [i, tie] of edges[h]) {
                if (core.has(i)) continue;
                all.add(i);
                const propagated = Math.min(R, w.X * tie);
                maxX = Math.max(maxX, propagated);
                if (propagated >= T) thresh.add(i);
              }
            for (const [rule, B] of [
              ["+X_thresh", thresh],
              ["+X_all", all],
            ]) {
              const members = new Set([...core.keys(), ...B]);
              const gains = { work: 0, property: 0, semanticOnly: 0, kin: 0 };
              for (const i of members) {
                if (registry.has(i)) continue;
                if (B.has(i)) gains.kin++;
                else if (anchor[i] === "work") gains.work++;
                else if (anchor[i] === "property") gains.property++;
                else throw Error("unexplained core gain");
              }
              const gain = Object.values(gains).reduce((a, b) => a + b, 0);
              const lost = [...registry].filter((i) => !members.has(i)).length;
              assert.equal(members.size, registry.size + gain - lost);
              assert.equal(leak(members), 0);
              audit.runs.push({
                id,
                k,
                reference,
                z0,
                variant,
                rule,
                N,
                D: D.length,
                DG: eligible.length,
                core: core.size,
                B: B.size,
                final: members.size,
                leak: leak(members),
                SEQ_res: registry.size,
                gain,
                ...gains,
                lost,
                boosted,
                under65Kin:
                  id === 44
                    ? [...B].filter((i) => !d[i] && ages[i] < 65).length
                    : 0,
                equalZ,
                maxX,
              });
            }
          }
    }
  }

  function total(rows, keys) {
    assert.equal(rows.length, 9);
    return {
      id: "Total",
      ...sum(rows.map((r) => Object.fromEntries(keys.map((k) => [k, r[k]])))),
    };
  }
  audit.baseline.push(
    total(audit.baseline, Object.keys(audit.baseline[0]).slice(1)),
  );
  for (const k of [3, 2]) {
    const t = total(
      audit.load.filter((r) => r.k === k),
      ["flat", "sequential", "saved"],
    );
    audit.load.push({ ...t, k, savedPct: pct(t.saved, t.flat) });
  }
  const fields = Object.keys(audit.runs[0]).slice(6, -1);
  for (const { k, reference, z0, variant, rule } of audit.runs.filter(
    (r) => r.id === 1,
  )) {
    const rows = audit.runs.filter(
      (r) =>
        r.id !== "Total" &&
        r.k === k &&
        r.reference === reference &&
        r.z0 === z0 &&
        r.variant === variant &&
        r.rule === rule,
    );
    audit.runs.push({
      k,
      reference,
      z0,
      variant,
      rule,
      ...total(rows, fields),
      maxX: Math.max(...rows.map((r) => r.maxX)),
    });
  }
  assert.equal(audit.runs.length, 640);
  console.log(audit.baseline.at(-1), audit.population);
  console.table(
    audit.runs.filter((r) => r.id === "Total" && r.z0 === 1.5 && r.k === 3),
    ["variant", "reference", "rule", "core", "B", "gain", "under65Kin", "maxX"],
  );
  fs.writeFileSync(
    "seq_audit_results.json",
    JSON.stringify(audit, null, 2) + "\n",
  );
}
run().catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
