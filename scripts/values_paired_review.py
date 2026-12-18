"""Read-only simulated review. Use --pair 1 through 6 before --summary."""
import argparse
from contextlib import closing
from hashlib import sha256
import json
import sqlite3

import values_paired_free as pilot


def blind(source, job, raw):
    """Render both arms as local sentence positions. Mark invalid entries separately."""
    items = job[-1]
    text = source["values_description"]
    spans = pilot.replay.segments(text)
    out = {}
    if not isinstance(raw, dict) or not isinstance(raw.get("supported"), list):
        return {"error": "invalid envelope"}
    for key in items:
        rows = [r for r in raw["supported"] if isinstance(r, dict) and r.get("id") == key]
        missing = raw.get("insufficient_evidence")
        if not isinstance(missing, list) or len(rows) + missing.count(key) != 1:
            out[key] = "invalid"
        elif not rows:
            out[key] = None
        else:
            row = rows[0]
            try:
                fixture = {"supported": rows, "insufficient_evidence": [k for k in items if k != key]}
                rendered, _, _ = pilot.render(source, job, fixture)
                quote = rendered["supported"][0]["quote"]
                start = text.index(quote)
                if text.find(quote, start + 1) >= 0:
                    raise ValueError("ambiguous")
                refs = [k for k, (a, b) in spans.items() if a < start + len(quote) and b > start]
            except (ValueError, TypeError, AttributeError, KeyError):
                refs = ["unverified"]
            out[key] = [row.get("score"), row.get("evidence"), refs, row.get("reason")]
    return out


def review(db, sources, labels, pair):
    jobs = pilot.prepare(sources, labels)
    if db.execute("select count(*) from paired153").fetchone() != (12,):
        raise ValueError("incomplete comparison")
    for i, (uid, _) in enumerate(pilot.replay.PAIRS):
        if pair and pair != i + 1:
            continue
        source = sources[uid]
        answers = {}
        for n in (2*i, 2*i+1):
            job = jobs[n]
            digest, side, payload, elapsed, usage = db.execute(
                "select p.digest,p.blind,p.payload,p.elapsed_ms,a.usage from paired153 p "
                "join attempts a on a.uid=p.id where p.id=? and a.stage=2", (pilot.PREFIX + str(n),)).fetchone()
            if sha256(job[2]).hexdigest() != digest or side not in (0, 1) or side in answers:
                raise ValueError("inconsistent pilot record")
            raw = pilot.bulk.regen.audit.parse(payload)
            if pair:
                answers[side] = blind(source, job, raw)
            else:
                result = {"arm": ("quotation", "numbered")[job[1]], "ms": elapsed,
                          "usage": json.loads(usage)}
                try:
                    _, scores, exact = pilot.render(source, job, raw)
                    result.update(valid=True, raw_valid=exact, scores=scores)
                except (ValueError, TypeError, AttributeError, KeyError):
                    result.update(valid=False)
                answers[side] = result
        packet = {"pair": i + 1, "A": answers[0], "B": answers[1]}
        if pair:
            text = source["values_description"]
            packet["sources"] = {k: text[a:b] for k, (a, b) in pilot.replay.segments(text).items()}
            packet["items"] = jobs[2*i][-1]
        print(json.dumps(packet, ensure_ascii=True))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--pair", type=int, choices=range(1, 7))
    mode.add_argument("--summary", action="store_true", help="Unblind only after freezing findings")
    args = parser.parse_args()
    sources = pilot.bulk.inventory()
    with closing(sqlite3.connect(pilot.bulk.LEDGER.as_uri() + "?mode=ro", uri=True)) as db:
        review(db, sources, pilot.bulk.regen.taxonomy(), args.pair)
