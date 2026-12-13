"""Bounded, local-only coverage experiment with optional free Gemini dispatch."""
import argparse
from contextlib import closing
import getpass
import hashlib
import json
import random
import sqlite3
import os
import re
import statistics

import values_domain_pilot as domains
import values_evidence_pilot as pilot

PREFIX = "coverage30-v1/"
POOL = pilot.BASE / "values-independent-review-113/structural_pass.txt"
DIGEST = "74bc6700eb2f7daa55cfc6a87c775fcdaff3b4c711ce71fbbd3b214b905f88f8"


def select():
    raw = POOL.read_bytes()
    if hashlib.sha256(raw).hexdigest() != DIGEST:
        raise ValueError("audit scope changed")
    pool = set(raw.decode().split()) - set("312 1578 2991 4145 5295 7267".split())
    sources = pilot.load_sources(pool)
    def grounding(uid):
        return statistics.mean(pair[0] for pair in sources[uid]["meta"]["gl_cs"]), int(uid)
    ordered = sorted(pool, key=grounding)
    rng = random.Random(114)
    selected = {}
    for i in range(3):
        group = ordered[i*len(ordered)//3:(i+1)*len(ordered)//3]
        group.sort(key=lambda u: (bool(re.search(r"(?im)^\s*(?:#+|section |\d+[.)] )", sources[u]["values_description"])),
                                  len(sources[u]["values_description"]), int(u)))
        for j in range(10):
            uid = rng.choice(group[j*len(group)//10:(j+1)*len(group)//10])
            selected[uid] = sources[uid]
    if len(selected) != 30:
        raise ValueError("sample size")
    return selected


def requests(sources, labels):
    for uid, source in sources.items():
        for index, value in enumerate(source["core_values"]["domains"], 1):
            if value is None:
                continue
            items = {k: v for k, v in labels.items() if k.startswith(f"{index}.")}
            body = json.loads(pilot.request(source, items, revised=True))
            instruction = body["systemInstruction"]["parts"][0]
            instruction["text"] = instruction["text"].replace("needs_review", "insufficient_evidence")
            instruction["text"] += " Copy short exact quotes with original capitalization and punctuation. Never paraphrase."
            schema = body["generationConfig"]["responseSchema"]
            schema["required"] = ["supported", "insufficient_evidence"]
            fields = schema["properties"]
            fields["insufficient_evidence"] = fields.pop("needs_review")
            yield f"{PREFIX}{uid}/{index}", items, json.dumps(body, ensure_ascii=False).encode()


def validate(source, items, reply):
    if not isinstance(reply, dict) or reply.keys() != {"supported", "insufficient_evidence"}:
        raise ValueError("invalid response fields")
    mapped = {"supported": reply["supported"], "needs_review": reply["insufficient_evidence"]}
    report, scores = pilot.parse_evidence(mapped)
    if report.keys() != items.keys():
        raise ValueError("invalid domain coverage")
    pilot.evaluate(source, items, scores, domain_only=True)
    return {k: None if v == "needs_review" else v["score"] for k, v in report.items()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--execute-free-tier", action="store_true")
    args = parser.parse_args()
    sources = select()
    jobs = list(requests(sources, pilot.regen.taxonomy()))
    print(len(sources), "profiles", len(jobs), "requests", sum(len(items) for _,items,_ in jobs), "items", flush=True)
    if not 0 < len(jobs) <= 300:
        raise ValueError("request scope")
    if not args.execute_free_tier:
        for attempt, items, body in jobs:
            source = sources[attempt.split("/")[1]]
            data = json.loads(json.loads(body)["contents"][0]["parts"][0]["text"])
            assert data == {"description": source["values_description"], "items": items}
            validate(source, items, {"supported": [], "insufficient_evidence": list(items)})
        return
    ledger = pilot.BASE / "values-regeneration/progress.sqlite"
    with closing(sqlite3.connect(ledger.as_uri() + "?mode=rw", uri=True)) as db:
        if db.execute("select hash from source_manifest").fetchall() != [(pilot.MANIFEST_HASH,)]:
            raise ValueError("ledger mismatch")
        digest = hashlib.sha256(b"".join(a.encode()+b for a,_,b in jobs)).hexdigest()
        with db:
            db.execute("create table if not exists coverage30_plan(id integer primary key, digest text)")
            db.execute("insert or ignore into coverage30_plan values(1,?)", (digest,))
            if db.execute("select digest from coverage30_plan where id=1").fetchone() != (digest,):
                raise ValueError("plan changed")
        key = os.environ.get("ISR_FREE_GEMINI_KEY") or getpass.getpass("Free-project Gemini key (hidden): ")
        if not key:
            raise SystemExit("Missing key")
        for n, (attempt, items, body) in enumerate(jobs, 1):
            reply = domains.fetch(db, attempt, body, key)
            state = "recorded"
            try:
                validate(sources[attempt.split("/")[1]], items, reply)
            except ValueError:
                state = "needs_review"
            with db:
                db.execute("update attempts set state=? where uid=? and stage=2", (state, attempt))
            print(n, "/", len(jobs), attempt, state, flush=True)


if __name__ == "__main__":
    main()
