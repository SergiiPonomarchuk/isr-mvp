"""Offline only. Inspect PR152 holds and prepare paired requests without dispatch."""
import argparse
from collections import Counter
from contextlib import closing
from copy import deepcopy
from hashlib import sha256
import json
import re
import sqlite3

import values_bulk_free as bulk

COHORT = """314 318 323 327 337 338 341 349 356 366 377 381 385 396 399 400 404
419 427 432 437 438 441 442 445 458 462 470 471 474 478 488 493 494 505 525
529 544 554 559""".split()
PAIRS = (("396", 5), ("505", 3), ("337", 10), ("478", 5), ("313", 1), ("316", 2))


def restore(text, quote):
    """Find a unique literal repair. Never use edit distance or change a word."""
    if not isinstance(quote, str) or not quote.strip() or quote in text:
        return None
    options = []
    if quote.startswith("I ") and len(quote.split()) >= 4:
        options.append(("also", "I also " + quote[2:]))
    if "*" not in quote:
        for word in re.finditer(r"\b\w+\b", quote):
            options.append(("emphasis", quote[:word.start()] + "*" + word.group()
                            + "*" + quote[word.end():]))
    hits = []
    for rule, candidate in options:
        pos = text.find(candidate)
        if pos < 0:
            continue
        if text.find(candidate, pos + 1) >= 0:
            return None
        end = pos + len(candidate)
        if ((pos and text[pos-1].isalnum()) or
                (end < len(text) and text[end].isalnum() and candidate[-1].isalnum())):
            continue
        hits.append((rule, pos, end))
    return hits[0] if len(hits) == 1 else None


def repair(source, original):
    reply = deepcopy(original)
    bulk.recover(source, reply)
    text = source["values_description"]
    audit = []
    for entry in reply["supported"]:
        hit = restore(text, entry["quote"])
        if hit:
            rule, start, end = hit
            entry["quote"] = text[start:end]
            audit.append((entry["id"], rule, start, end))
    return reply, audit


def segments(text):
    """Use character offsets, preserving punctuation, Unicode and original gaps."""
    spans = {}
    for match in re.finditer(r"\S[^\r\n]*?(?:(?<=[.!?])(?=\s)|(?=[\r\n]|\Z))", text):
        start, end = match.span()
        spans[f"S{len(spans)+1:03d}"] = (start, end)
    if not spans:
        raise ValueError("empty description")
    return spans


def numbered_body(source, items, baseline):
    body = json.loads(baseline)
    text = source["values_description"]
    part = body["contents"][0]["parts"][0]
    if json.loads(part["text"]) != {"description": text, "items": items}:
        raise ValueError("baseline input mismatch")
    refs = {key: text[a:b] for key, (a, b) in segments(text).items()}
    part["text"] = json.dumps({"sources": refs, "items": items}, ensure_ascii=False)
    instruction = body["systemInstruction"]["parts"][0]
    rubric = bulk.pilot.RUBRIC.replace("needs_review", "insufficient_evidence")
    if not instruction["text"].startswith(rubric):
        raise ValueError("rubric changed")
    instruction["text"] = rubric.replace(
        "record a short verbatim contiguous quotation",
        "select the shortest sufficient contiguous passage from sources"
    ) + (
        " Read sources in order, including surrounding qualifications and exceptions. "
        "Return each supplied item ID once, either in supported with id, evidence "
        "(direct or indirect), score, source_ids and reason (empty for direct), or in "
        "insufficient_evidence. source_ids contains one source key or two consecutive "
        "keys in reading order. Never invent keys. If no such passage supports the "
        "score with its qualifications, use insufficient_evidence."
    )
    schema = body["generationConfig"]["responseSchema"]["properties"]["supported"]["items"]
    schema["required"].remove("quote")
    schema["required"].append("source_ids")
    del schema["properties"]["quote"]
    schema["properties"]["source_ids"] = {"type": "ARRAY", "items": {"type": "STRING"}}
    return json.dumps(body, ensure_ascii=False).encode()


def resolve(source, items, baseline, digest, original):
    if sha256(numbered_body(source, items, baseline)).hexdigest() != digest:
        raise ValueError("request mismatch")
    text = source["values_description"]
    spans = segments(text)
    keys = list(spans)
    reply = deepcopy(original)
    if not isinstance(reply, dict) or not isinstance(reply.get("supported"), list):
        raise ValueError("invalid response")
    for row in reply["supported"]:
        if not isinstance(row, dict) or "quote" in row:
            raise ValueError("unexpected entry")
        refs = row.pop("source_ids", None)
        if (not isinstance(refs, list) or len(refs) not in (1, 2)
                or any(not isinstance(k, str) or k not in spans for k in refs)):
            raise ValueError("invalid source reference")
        pos = keys.index(refs[0])
        if refs != keys[pos:pos+len(refs)]:
            raise ValueError("nonconsecutive references")
        if row.get("evidence") == "direct" and row.get("reason") != "":
            raise ValueError("unexpected direct reason")
        row["quote"] = text[spans[refs[0]][0]:spans[refs[-1]][1]]
    return reply, bulk.coverage.validate(source, items, reply)


def replay(db, sources, labels, details):
    counts = Counter()
    passed = []
    for uid in COHORT:
        source = sources[uid]
        if db.execute("select state,vector from bulk31_profiles where uid=?", (uid,)).fetchone() != (
                "needs_review", None):
            raise ValueError("cohort hold changed")
        scores = {}
        for attempt, items, body in bulk.jobs(uid, source, labels):
            counts["domains"] += 1
            payload, = db.execute("select payload from evidence_replies where attempt in (?,?)",
                                  (attempt, attempt + "/retry")).fetchall()
            original = bulk.regen.audit.parse(payload[0])
            baseline = deepcopy(original)
            bulk.recover(source, baseline)
            try:
                scores.update(bulk.coverage.validate(source, items, baseline))
                continue
            except ValueError as error:
                if str(error) != "quotation absent from source":
                    counts["other_holds"] += 1
                    continue
            counts["quotation_holds"] += 1
            counts["failed_items"] += sum(row["quote"] not in source["values_description"]
                                          for row in baseline["supported"])
            repaired, audit = repair(source, original)
            for item, rule, start, end in audit:
                counts[rule] += 1
                if details:
                    print(uid, item, rule, start, end)
            try:
                scores.update(bulk.coverage.validate(source, items, repaired))
                counts["recovered_domains"] += 1
            except ValueError:
                counts["remaining_quotation_holds"] += 1
        if len(scores) == sum(len(items) for _, items, _ in bulk.jobs(uid, source, labels)):
            bulk.assemble(source, labels, scores)
            passed.append(uid)
    print(dict(counts), "Mechanical pass only", passed)


def round_trip(source, items, baseline, digest, original):
    """Exercise routing with existing quotes. Never infer a reference for missing text."""
    text = source["values_description"]
    spans = segments(text)
    saved, _ = repair(source, original)
    checked = Counter()
    for entry in saved["supported"]:
        quote = entry["quote"]
        start = text.find(quote)
        if start < 0 or text.find(quote, start + 1) >= 0:
            checked["absent_or_ambiguous"] += 1
            continue
        refs = [k for k, (a, b) in spans.items() if a < start + len(quote) and b > start]
        if not 1 <= len(refs) <= 2:
            checked["outside_span_limit"] += 1
            continue
        # Isolate one entry in a synthetic envelope. Never reuse it as an assessment.
        row = dict(entry, source_ids=refs)
        del row["quote"]
        mock = {"supported": [row], "insufficient_evidence": [k for k in items if k != row["id"]]}
        resolved, scores = resolve(source, items, baseline, digest, mock)
        if quote not in resolved["supported"][0]["quote"] or scores[row["id"]] != row["score"]:
            raise ValueError("round trip failed")
        checked["round_tripped"] += 1
    return checked


def plan(db, sources, labels):
    checks = Counter()
    manifest = sha256()
    sizes = []
    for index, (uid, domain) in enumerate(PAIRS):
        items, baseline = next((items, body) for name, items, body in bulk.jobs(uid, sources[uid], labels)
                               if name == f"{bulk.PREFIX}{uid}/{domain}")
        variant = numbered_body(sources[uid], items, baseline)
        name = f"{bulk.PREFIX}{uid}/{domain}"
        payload, = db.execute("select payload from evidence_replies where attempt in (?,?)",
                              (name, name + "/retry")).fetchall()
        checks.update(round_trip(sources[uid], items, baseline, sha256(variant).hexdigest(),
                                 bulk.regen.audit.parse(payload[0])))
        pair = [baseline, variant]
        if index % 2:
            pair.reverse()
        for body in pair:
            manifest.update(sha256(body).digest())
            sizes.append(len(body))
        print(uid, domain, len(items), "items", len(segments(sources[uid]["values_description"])),
              "sources", len(baseline), len(variant), "bytes")
    print("Saved evidence fixtures", dict(checks))
    print(len(sizes), "prepared, maximum bytes", max(sizes), "digest", manifest.hexdigest())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--details", action="store_true", help="show synthetic IDs and restoration offsets")
    args = parser.parse_args()
    sources, labels = bulk.inventory(), bulk.regen.taxonomy()
    with closing(sqlite3.connect(":memory:")) as snapshot:
        with closing(sqlite3.connect(bulk.LEDGER.as_uri()+"?mode=ro", uri=True)) as db:
            db.backup(snapshot)
        bulk.check_plan(snapshot, sources, labels, False)
        replay(snapshot, sources, labels, args.details)
        plan(snapshot, sources, labels)


if __name__ == "__main__":
    main()
