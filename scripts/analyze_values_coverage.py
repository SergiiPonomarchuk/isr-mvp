"""Read-only analysis of the coverage pilot. Output only aggregate results."""
from collections import Counter
from contextlib import closing
import json
from pathlib import Path
import random
import re
import argparse
import sqlite3
import subprocess

import values_coverage30 as experiment
from values_coverage30 import pilot


def recover(source, reply):
    """Reconstruct exact text in memory only. Never infer scores or missing IDs."""
    text = source["values_description"]
    changes = {}
    for row in reply["supported"]:
        quote = row["quote"]
        if not isinstance(quote, str) or not quote.strip() or quote in text:
            continue
        matches = list(re.finditer(re.escape(quote), text, re.IGNORECASE))
        if len(matches) == 1:
            exact = matches[0].group()
            rule = "case"
        else:
            exact = pilot.source_quote(text, quote)
            if exact not in text:
                continue
            rule = "ellipsis"
        row["quote"] = exact
        changes[row["id"]] = rule
    return changes


def inspect(db, recovery=False):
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
        if recovery:
            restored = recover(sources[uid], reply)
            if restored:
                print("Restored", attempt, restored)
        try:
            valid = experiment.validate(sources[uid], items, reply)
        except ValueError as error:
            if recovery:
                print("Hold", attempt, str(error))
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


def analyze(rows, labels, broader=False, mapping_sensitivity=False, vote_weights=False):
    script = (Path(__file__).with_name("compare_contribution_mappings.js")
              if mapping_sensitivity else Path(__file__).with_suffix(".js"))
    if vote_weights:
        script = Path(__file__).with_name("replay_contribution_vote_weights.js")
    rng = random.Random(114)
    for mode, sample in [("clean", [r for r in rows if not r["held"]]), ("diagnostic", rows)]:
        print(mode, len(sample), "profiles", flush=True)
        groups = {}
        for size in (2, 5, 10, 20, 30):
            if size <= len(sample):
                groups[size] = [rng.sample(range(len(sample)), size) for _ in range(1 if size == len(sample) else 500)]
        data = json.dumps(dict(rows=sample, ids=labels, groups=groups, broader=broader))
        subprocess.run(["node", str(script)], input=data, text=True, check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--recover", action="store_true")
    analysis = parser.add_mutually_exclusive_group()
    analysis.add_argument("--broader", action="store_true")
    analysis.add_argument("--mapping-sensitivity", action="store_true")
    analysis.add_argument("--vote-weights", action="store_true")
    args = parser.parse_args()
    ledger = pilot.BASE / "values-regeneration/progress.sqlite"
    with closing(sqlite3.connect(ledger.as_uri() + "?mode=ro", uri=True)) as db:
        analyze(*inspect(db, args.recover), broader=args.broader,
                mapping_sensitivity=args.mapping_sensitivity, vote_weights=args.vote_weights)
