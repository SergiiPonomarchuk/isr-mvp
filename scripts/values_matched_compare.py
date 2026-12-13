"""Matched comparison against the pinned 30-profile pilot. Defaults to offline."""
import argparse
from collections import Counter
from contextlib import closing
import getpass
import hashlib
import json
import sqlite3
import time

import values_coverage30 as coverage
from values_coverage30 import pilot

MODEL = "gemini-3.5-flash-lite"
PREFIX = "matched35-v1/"


def plan(db, paired=False):
    pool = coverage.select()
    labels = pilot.regen.taxonomy()
    original = list(coverage.requests(pool, labels))
    digest = hashlib.sha256(b"".join(a.encode()+b for a, _, b in original)).hexdigest()
    if db.execute("select digest from coverage30_plan where id=1").fetchone() != (digest,):
        raise ValueError("baseline drift")
    jobs = []
    for index in (2, 7, 12, 17, 22, 27):
        uid = list(pool)[index]
        singles = [(a, items, body) for a, items, body in original if a.split("/")[1] == uid]
        for a, items, body in singles:
            saved = next((a + suffix for suffix in ("", "/retry", "/recovery") if stored(db, a + suffix)), a)
            jobs.append(("baseline", uid, saved, items, body))
        single_jobs = [("single", uid, PREFIX+"single/"+a[len(coverage.PREFIX):], items, body)
                       for a, items, body in singles]
        groups = []
        start = 0
        while start < len(singles):
            width = 2 if paired or len(singles)-start in (2, 4) else 3
            part = singles[start:start+width]
            if paired and len(part) == 1:
                # Reuse the exact single-domain control for an odd trailing domain.
                control = next(job for job in reversed(jobs) if job[0] == "baseline")
                groups.append(("paired", *control[1:]))
                break
            if len(part) < 2:
                raise ValueError("unpaired domain")
            start += width
            items = {k:v for _, domain, _ in part for k,v in domain.items()}
            body = json.loads(part[0][2])
            data = body["contents"][0]["parts"][0]
            data["text"] = json.dumps(dict(description=pool[uid]["values_description"], items=items), ensure_ascii=False)
            mode = "paired" if paired else "grouped"
            prefix = "matched31-v1/" if paired else PREFIX
            groups.append((mode, uid, f"{prefix}{mode}/{uid}/{start}", items,
                           json.dumps(body, ensure_ascii=False).encode()))
        if paired:
            jobs.extend(groups)
        else:
            jobs.extend(single_jobs + groups if index % 2 else groups + single_jobs)
    return pool, jobs


def stored(db, attempt):
    return db.execute("select payload,usage from evidence_replies join attempts on uid=attempt "
                      "where attempt=? and stage=2", (attempt,)).fetchone()


def lookup(db, attempt):
    for suffix in ("", "/retry", "/recovery"):
        row = stored(db, attempt + suffix)
        if row:
            return row
    return None


def summarize(db, pool, jobs):
    """Compare whole-request acceptance and item-level diagnostics separately."""
    estimates = {}
    available = {}
    for name, uid, attempt, items, _ in jobs:
        available.setdefault(name, set())
        if lookup(db, attempt):
            available[name].update((uid, k) for k in items)
    common_scope = set.intersection(*available.values())
    print("Matched item positions", len(common_scope))
    for mode in available:
        counts = Counter()
        failed = set()
        scores = {}
        for name, uid, attempt, items, _ in jobs:
            if mode != name:
                continue
            counts["applicable"] += len(items)
            row = lookup(db, attempt)
            if not row:
                failed.add(uid)
                counts["missing"] += 1
                continue
            counts["replies"] += 1
            counts["tokens"] += json.loads(row[1])["totalTokenCount"]
            reply = json.loads(row[0])
            try:
                values = coverage.validate(pool[uid], items, reply)
                counts["accepted"] += 1
                counts["accepted_scores"] += sum(v is not None for v in values.values())
            except ValueError as error:
                failed.add(uid)
                counts[str(error)] += 1
            if not isinstance(reply, dict) or not isinstance(reply.get("supported"), list):
                continue
            entries = [e for e in reply["supported"] if isinstance(e, dict) and isinstance(e.get("id"), str)]
            seen = Counter(e["id"] for e in entries)
            for entry in entries:
                item = entry["id"]
                if item not in items or seen[item] != 1 or item in reply.get("insufficient_evidence", []):
                    continue
                try:
                    coverage.validate(pool[uid], {item: items[item]}, {"supported": [entry], "insufficient_evidence": []})
                except ValueError:
                    continue
                scores[uid, item] = entry["score"]
                counts[entry["evidence"]] += 1
        counts["matched_quotes"] = len(scores)
        counts["maximum"] = sum(v == 100 for v in scores.values())
        counts["passing_profiles"] = len({j[1] for j in jobs}) - len(failed)
        counts["common_matched"] = len(scores.keys() & common_scope)
        estimates[mode] = scores
        print(mode, dict(counts))
    pairs = [("baseline", "paired")] if "paired" in estimates else [("baseline", "single"), ("single", "grouped")]
    for left, right in pairs:
        a, b = estimates[left], estimates[right]
        common = a.keys() & b.keys()
        if common:
            difference = sum(abs(a[k]-b[k]) for k in common) / len(common)
            print(left, right, "shared", len(common), "mean absolute difference", round(difference, 2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--execute-free-tier", action="store_true")
    parser.add_argument("--report", action="store_true")
    parser.add_argument("--recover-503", action="store_true")
    parser.add_argument("--paired-31", action="store_true")
    args = parser.parse_args()
    ledger = pilot.BASE / "values-regeneration/progress.sqlite"
    live = args.execute_free_tier and not args.report
    with closing(sqlite3.connect(ledger.as_uri() + ("?mode=rw" if live else "?mode=ro"), uri=True)) as db:
        pool, jobs = plan(db, args.paired_31)
        print(Counter(j[0] for j in jobs), flush=True)
        for mode, uid, attempt, items, body in jobs:
            if attempt.startswith(coverage.PREFIX) and not stored(db, attempt):
                raise SystemExit("Missing baseline " + attempt)
            data = json.loads(json.loads(body)["contents"][0]["parts"][0]["text"])
            if data != dict(description=pool[uid]["values_description"], items=items):
                raise ValueError("request drift")
        if args.report:
            summarize(db, pool, jobs)
            return
        if not live:
            return
        key = None
        for mode, uid, attempt, items, body in jobs:
            row = lookup(db, attempt)
            if not row and live:
                if attempt.startswith(coverage.PREFIX):
                    raise SystemExit("baseline unavailable")
                suffixes = ("", "/retry")
                if args.recover_503:
                    failures = db.execute("select count(*) from attempts where uid in (?,?) and state='http503'",
                                          (attempt, attempt + "/retry")).fetchone()[0]
                    if failures != 2:
                        continue
                    suffixes = ("/recovery",)
                if not key:
                    key = getpass.getpass("Enter ONLY a confirmed Free project Gemini key (hidden): ").strip()
                    if not key:
                        raise SystemExit("Missing free project credential")
                for suffix in suffixes:
                    identity = attempt + suffix
                    prior = db.execute("select state from attempts where uid=? and stage=2", (identity,)).fetchone()
                    if prior == ("http503",):
                        continue
                    try:
                        coverage.domains.fetch(db, identity, body, key, model=pilot.MODEL if args.paired_31 else MODEL)
                    except ValueError as exc:
                        if str(exc) != "provider HTTP 503":
                            raise
                        with db:
                            db.execute("update attempts set state='http503' where uid=? and stage=2", (identity,))
                        time.sleep(20)
                        continue
                    row = stored(db, identity)
                    break
            if not row:
                row = stored(db, attempt + "/retry")
            if not row:
                print(attempt, "missing")
                continue
            reply = json.loads(row[0])
            try:
                values = coverage.validate(pool[uid], items, reply)
                state = "valid"
                scored = sum(v is not None for v in values.values())
            except ValueError as exc:
                state, scored = str(exc), None
            if live and not attempt.startswith(coverage.PREFIX):
                with db:
                    db.execute("update attempts set state=? where uid in (?,?,?) and state='reserved'",
                               (state, attempt, attempt + "/retry", attempt + "/recovery"))
            print(attempt, state, scored, len(items), json.loads(row[1]).get("totalTokenCount"), flush=True)


if __name__ == "__main__":
    main()
