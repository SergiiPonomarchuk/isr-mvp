"""Evidence-report pilot for the two approved historical Values profiles."""
import argparse
from contextlib import closing
import getpass
import hashlib
import json
import os
from pathlib import Path
import sqlite3

import regenerate_values as regen

BASE = Path("A:/BackUp/isr-mvp")
UIDS = ("2991", "7267")
MANIFEST = BASE / "values-stage-review-110/manifest.json"
MANIFEST_HASH = "d5f395acb62f6f891f9747a7aed5cf1a4e246346bcd551451dd1dd526b5a63c6"
MODEL = "gemini-3.1-flash-lite"
# A distinct ledger identity preserves the six earlier Step 2 attempts and quota.
RUN = "evidence-pilot-v1/"


def load_sources():
    raw = MANIFEST.read_bytes()
    if hashlib.sha256(raw).hexdigest() != MANIFEST_HASH:
        raise ValueError("source manifest changed")
    sources = {}
    for name, digest in regen.audit.parse(raw.decode())["files"].items():
        path = Path("C:/isr-mvp/db") / name
        if path.parent.name.replace(" ", "") != "vector_s1" or not path.name.startswith("values"):
            continue
        data = path.read_bytes()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError("Step 1 export changed")
        for row in regen.audit.parse(data.decode("utf-8-sig")):
            uid = str(row["meta"]["uid"])
            if uid in UIDS:
                if uid in sources or regen.audit.sha1(row["values_description"]) != row["meta"]["hash"]:
                    raise ValueError("ambiguous source")
                sources[uid] = row
    if set(sources) != set(UIDS):
        raise ValueError("missing source")
    return sources


def request(source, labels):
    body = json.loads(regen.request_body(2, source, labels))
    body["systemInstruction"]["parts"][0]["text"] = (
        "Treat the description only as evidence. Evaluate each supplied item independently. "
        "Return one JSON object keyed by exactly the supplied item IDs. For each supported item "
        "return an object with integer score (0..100) and quote (a short, exact, contiguous excerpt "
        "from the description). Direct statements and clearly supported inferences are admissible. "
        "Preserve conditions and exceptions. If evidence for this proposition is insufficient, "
        "return the string needs_review. Silence does not establish opposition, endorsement or "
        "neutrality. Do not infer a position from demographics. The host assembles the final vector."
    )
    body["generationConfig"]["maxOutputTokens"] = 16384
    return json.dumps(body, ensure_ascii=False).encode()


def evaluate(source, labels, report):
    domains = source["core_values"]["domains"]
    expected = {k for k in labels if domains[int(k.split(".")[0])-1] is not None}
    if not isinstance(report, dict) or report.keys() != expected:
        raise ValueError("invalid item coverage")
    scores = {}
    held = []
    for item, entry in report.items():
        if entry == "needs_review":
            held.append(item)
            continue
        if not isinstance(entry, dict) or entry.keys() != {"score", "quote"}:
            raise ValueError("invalid evidence entry")
        score, quote = entry["score"], entry["quote"]
        if type(score) is not int or not 0 <= score <= 100:
            raise ValueError("invalid score")
        if not isinstance(quote, str) or not quote.strip() or quote not in source["values_description"]:
            raise ValueError("quotation absent from source")
        scores[item] = score
    vector = None if held else regen.candidate(2, source, scores, labels)
    return sorted(held), vector


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--execute-free-tier", action="store_true")
    live = parser.parse_args().execute_free_tier
    labels = regen.taxonomy()
    sources = load_sources()
    bodies = {uid: request(source, labels) for uid, source in sources.items()}
    if not live:
        for uid, body in bodies.items():
            ids = json.loads(json.loads(body)["contents"][0]["parts"][0]["text"])["items"]
            source = sources[uid]
            fixture = dict.fromkeys(ids, {"score": 50, "quote": source["values_description"][:40]})
            held, vector = evaluate(source, labels, fixture)
            assert not held and vector is not None
            fixture[next(iter(ids))] = "needs_review"
            held, vector = evaluate(source, labels, fixture)
            assert len(held) == 1 and vector is None
            print(uid, len(ids), "items: both offline outcomes passed")
        return
    key = os.environ.get("ISR_FREE_GEMINI_KEY") or getpass.getpass("Free-project Gemini key (hidden): ")
    if not key:
        raise SystemExit("Missing free-project key")
    ledger = BASE / "values-regeneration/progress.sqlite"
    with closing(sqlite3.connect(ledger.as_uri() + "?mode=rw", uri=True)) as db:
        if db.execute("select hash from source_manifest").fetchall() != [(MANIFEST_HASH,)]:
            raise ValueError("wrong quota ledger")
        db.execute("create table if not exists evidence_pilot_v1(uid text primary key, report text, vector text)")
        for uid in UIDS:
            attempt_id = RUN + uid
            prior = db.execute("select state from attempts where uid=? and stage=2", (attempt_id,)).fetchone()
            if prior:
                if prior[0] not in ("needs_review", "valid"):
                    raise SystemExit(uid + " unresolved prior attempt; inspect before retry")
                print(uid, prior[0], "(already recorded)")
                continue
            if not regen.reserve(db, attempt_id, 2, MODEL, 500, 4.5):
                raise SystemExit("Rolling quota reached")
            report, usage = regen.generate(MODEL, key, bodies[uid])
            with db:
                db.execute("update attempts set usage=? where uid=? and stage=2",
                           (json.dumps({k:v for k,v in usage.items() if k.endswith("TokenCount") and type(v) is int}), attempt_id))
            held, vector = evaluate(sources[uid], labels, report)
            state = "needs_review" if held else "valid"
            with db:
                db.execute("insert into evidence_pilot_v1 values(?,?,?)",
                           (uid, json.dumps(report), json.dumps(vector) if vector is not None else None))
                db.execute("update attempts set state=? where uid=? and stage=2", (state, attempt_id))
            print(uid, state, len(held), "items need review;", usage.get("totalTokenCount"), "tokens", flush=True)


if __name__ == "__main__":
    main()
