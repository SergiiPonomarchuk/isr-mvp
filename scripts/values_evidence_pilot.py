"""Evidence-report pilot for the two approved historical Values profiles."""
import argparse
from contextlib import closing
import getpass
import hashlib
import json
import os
import re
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
        "Evaluate every supplied item independently. Treat the narrative only as evidence. "
        "Return a supported array containing only items supported by direct statements or "
        "clear inferences. Include each supported canonical id once, with an integer score "
        "0..100 and a short exact contiguous quote from the narrative. Preserve conditions "
        "and exceptions. Silence does not establish opposition, endorsement or neutrality. "
        "Omit unsupported items. The host marks every omission needs_review."
    )
    body["generationConfig"]["responseSchema"] = {
        "type": "OBJECT", "required": ["supported"],
        "properties": {"supported": {"type": "ARRAY", "items": {
            "type": "OBJECT", "required": ["id", "score", "quote"],
            "properties": {"id": {"type": "STRING"}, "score": {"type": "INTEGER"},
                           "quote": {"type": "STRING"}}
        }}}
    }
    body["generationConfig"]["maxOutputTokens"] = 16384
    return json.dumps(body, ensure_ascii=False).encode()


def source_quote(text, quote):
    """Restore a single unambiguous omission. Keep the original reply for audit."""
    if not isinstance(quote, str) or quote in text or quote.count("...") != 1:
        return quote
    left, right = (part.strip() for part in quote.split("..."))
    if min(len(left), len(right)) < 12 or text.count(left) != 1 or text.count(right) != 1:
        return quote
    start = text.index(left)
    stop = text.index(right)
    gap = text[start + len(left):stop]
    if not gap or len(gap) > 200 or re.search(r"[.!?\r\n]", gap):
        return quote
    return text[start:stop + len(right)]


def expand_report(source, labels, reply):
    domains = source["core_values"]["domains"]
    report = {k: "needs_review" for k in labels if domains[int(k.split(".")[0])-1] is not None}
    if not isinstance(reply, dict) or reply.keys() != {"supported"} or not isinstance(reply["supported"], list):
        raise ValueError("invalid evidence envelope")
    for entry in reply["supported"]:
        if not isinstance(entry, dict) or entry.keys() != {"id", "score", "quote"}:
            raise ValueError("invalid supported entry")
        item = entry["id"]
        if not isinstance(item, str) or report.get(item) != "needs_review":
            raise ValueError("unknown or duplicate item")
        quote = source_quote(source["values_description"], entry["quote"])
        report[item] = {"score": entry["score"], "quote": quote}
    return report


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
    parser.add_argument("--retry-2991", action="store_true")
    args = parser.parse_args()
    labels = regen.taxonomy()
    sources = load_sources()
    bodies = {uid: request(source, labels) for uid, source in sources.items()}
    if not args.execute_free_tier:
        for uid, body in bodies.items():
            ids = json.loads(json.loads(body)["contents"][0]["parts"][0]["text"])["items"]
            source = sources[uid]
            entries = [{"id": item, "score": 50, "quote": source["values_description"][:40]} for item in ids]
            fixture = expand_report(source, labels, {"supported": entries})
            held, vector = evaluate(source, labels, fixture)
            assert not held and vector is not None
            fixture = expand_report(source, labels, {"supported": entries[1:]})
            held, vector = evaluate(source, labels, fixture)
            assert len(held) == 1 and vector is None
            print(uid, len(ids), "items: both offline outcomes passed")
        return
    key = os.environ.get("ISR_FREE_GEMINI_KEY")
    ledger = BASE / "values-regeneration/progress.sqlite"
    with closing(sqlite3.connect(ledger.as_uri() + "?mode=rw", uri=True)) as db:
        if db.execute("select hash from source_manifest").fetchall() != [(MANIFEST_HASH,)]:
            raise ValueError("wrong quota ledger")
        db.execute("create table if not exists evidence_pilot_v1(uid text primary key, report text, vector text)")
        run(db, sources, labels, bodies, key, args.retry_2991)


def run(db, sources, labels, bodies, key, retry):
    db.execute("create table if not exists evidence_replies(attempt text primary key, payload text)")
    for uid in UIDS:
        attempt = RUN + uid
        lookup = "select state,usage from attempts where uid=? and stage=2"
        prior = db.execute(lookup, (attempt,)).fetchone()
        if uid == "2991" and prior and prior[0] == "reserved" and prior[1]:
            saved = db.execute("select 1 from evidence_replies where attempt=?", (attempt,)).fetchone()
            if not saved and json.loads(prior[1]).get("totalTokenCount") == 4853:
                if not retry:
                    print("2991 original reply unavailable. Use --retry-2991 for one replacement.")
                    continue
                attempt += "/replacement-1"
                prior = db.execute(lookup, (attempt,)).fetchone()
        if prior and prior[0] in ("valid", "needs_review"):
            print(uid, prior[0], "(already recorded)")
            continue
        if prior:
            saved = db.execute("select payload from evidence_replies where attempt=?", (attempt,)).fetchone()
            if not saved:
                raise SystemExit(uid + " unresolved reservation. Inspect before retry.")
            reply = json.loads(saved[0])
            usage = json.loads(prior[1])
        else:
            if not key:
                key = getpass.getpass("Free-project Gemini key (hidden): ")
                if not key:
                    raise SystemExit("Missing free-project key")
            if not regen.reserve(db, attempt, 2, MODEL, 500, 4.5):
                raise SystemExit("Rolling quota reached")
            reply, metadata = regen.generate(MODEL, key, bodies[uid])
            usage = {k: v for k, v in metadata.items() if k.endswith("TokenCount") and type(v) is int}
            with db:
                db.execute("insert into evidence_replies values(?,?)", (attempt, json.dumps(reply)))
                db.execute("update attempts set usage=? where uid=? and stage=2", (json.dumps(usage), attempt))
        try:
            report = expand_report(sources[uid], labels, reply)
            held, vector = evaluate(sources[uid], labels, report)
        except ValueError as error:
            print(uid, "saved for offline diagnosis:", error)
            continue
        state = "needs_review" if held else "valid"
        with db:
            db.execute("insert into evidence_pilot_v1 values(?,?,?)",
                       (uid, json.dumps(report), json.dumps(vector) if vector is not None else None))
            db.execute("update attempts set state=? where uid=? and stage=2", (state, attempt))
        print(uid, state, len(held), "items need review;", usage.get("totalTokenCount"), "tokens", flush=True)


if __name__ == "__main__":
    main()
