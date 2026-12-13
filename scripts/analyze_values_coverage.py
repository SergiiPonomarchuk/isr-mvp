"""Read-only analysis of the coverage pilot. Output only aggregate results."""
from collections import Counter
from contextlib import closing
import json
from pathlib import Path
import random
import sqlite3
import subprocess

import values_coverage30 as experiment
from values_coverage30 import pilot


def inspect(db):
    sources = experiment.select()
    labels = pilot.regen.taxonomy()
    scores = {uid: {} for uid in sources}
    held = set()
    counts = Counter()
    for attempt, items, _ in experiment.requests(sources, labels):
        uid = attempt.split("/")[1]
        saved = db.execute("select payload from evidence_replies where attempt=?", (attempt,)).fetchone()
        if not saved:
            saved = db.execute("select payload from evidence_replies where attempt=?", (attempt + "/retry",)).fetchone()
        if not saved:
            saved = db.execute("select payload from evidence_replies where attempt=?", (attempt + "/recovery",)).fetchone()
        if not saved:
            raise ValueError("incomplete pilot")
        reply = json.loads(saved[0])
        try:
            valid = experiment.validate(sources[uid], items, reply)
        except ValueError as error:
            held.add(uid)
            counts[str(error)] += 1
            # Diagnostic sensitivity analysis can retain individually verified entries.
            valid = {}
            rows = reply.get("supported", []) if isinstance(reply, dict) else []
            if isinstance(rows, list):
                seen = Counter(r["id"] for r in rows if isinstance(r, dict) and isinstance(r.get("id"), str))
                for row in rows:
                    if not isinstance(row, dict) or not isinstance(row.get("id"), str):
                        continue
                    item = row["id"]
                    if item not in items or seen[item] != 1 or item in (reply.get("insufficient_evidence") or []):
                        continue
                    try:
                        valid.update(experiment.validate(sources[uid], {item: items[item]},
                                                         {"supported": [row], "insufficient_evidence": []}))
                    except ValueError:
                        continue
        scores[uid].update(valid)
    rows = []
    for uid, source in sources.items():
        groups = [[scores[uid].get(k) for k in labels if k.startswith(f"{i}.")] for i in range(1, 11)]
        rows.append(dict(items=groups, domains=source["core_values"]["domains"], weight=1,
                         preferences=source["conflict_resolution"], shifts=source["contextual_shifts"],
                         held=uid in held))
    print("Held profiles", len(held), "domain errors", dict(counts), flush=True)
    return rows, list(labels)


def analyze(rows, labels):
    rng = random.Random(114)
    for mode, sample in [("clean", [r for r in rows if not r["held"]]), ("diagnostic", rows)]:
        print(mode, len(sample), "profiles", flush=True)
        groups = {}
        for size in (2, 5, 10, 20, 30):
            if size <= len(sample):
                groups[size] = [rng.sample(range(len(sample)), size) for _ in range(1 if size == len(sample) else 500)]
        data = json.dumps(dict(rows=sample, ids=labels, groups=groups))
        subprocess.run(["node", str(Path(__file__).with_suffix(".js"))], input=data, text=True, check=True)


if __name__ == "__main__":
    ledger = pilot.BASE / "values-regeneration/progress.sqlite"
    with closing(sqlite3.connect(ledger.as_uri() + "?mode=ro", uri=True)) as db:
        analyze(*inspect(db))
