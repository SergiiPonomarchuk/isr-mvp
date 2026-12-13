"""Compare domain-sized Step 2 requests with the two earlier evidence pilots."""
import argparse
from contextlib import closing
import getpass
import json
import os
import sqlite3

import values_evidence_pilot as pilot

PREFIX = "evidence-domain-v1/"


def plan(sources, labels):
    jobs = {}
    for uid in pilot.UIDS:
        source = sources[uid]
        jobs[uid] = {}
        for domain, score in enumerate(source["core_values"]["domains"], 1):
            if score is None:
                continue
            items = {k: v for k, v in labels.items() if k.startswith(f"{domain}.")}
            jobs[uid][domain] = (items, pilot.request(source, items, revised=True))
    if [len(group) for group in jobs.values()] != [9, 10]:
        raise ValueError("unexpected domain scope")
    return jobs


def validate_domain(source, items, reply):
    report, scores = pilot.parse_evidence(reply)
    if report.keys() != items.keys():
        raise ValueError("domain item coverage")
    for item, entry in scores.items():
        if entry == "needs_review":
            continue
        quote = entry["quote"]
        if isinstance(quote, str):
            entry["quote"] = pilot.source_quote(source["values_description"], quote)
            report[item]["quote"] = entry["quote"]
    pilot.evaluate(source, items, scores, domain_only=True)
    return report, scores


def fetch(db, attempt, body, key, model=pilot.MODEL):
    prior = db.execute("select state from attempts where uid=? and stage=2", (attempt,)).fetchone()
    if prior:
        saved = db.execute("select payload from evidence_replies where attempt=?", (attempt,)).fetchone()
        if not saved:
            raise SystemExit(attempt + " unresolved reservation. Inspect before retry.")
        return json.loads(saved[0])
    if not pilot.regen.reserve(db, attempt, 2, model, 500, 4.5):
        raise SystemExit("Rolling allowance reached.")
    reply, metadata = pilot.regen.generate(model, key, body)
    usage = {k: v for k, v in metadata.items() if k.endswith("TokenCount") and type(v) is int}
    with db:
        db.execute("insert into evidence_replies values(?,?)", (attempt, json.dumps(reply)))
        db.execute("update attempts set usage=? where uid=? and stage=2", (json.dumps(usage), attempt))
    return reply


def run(db, sources, labels, jobs, key):
    if db.execute("select hash from source_manifest").fetchall() != [(pilot.MANIFEST_HASH,)]:
        raise ValueError("wrong quota ledger")
    db.execute("create table if not exists evidence_domains_v1(uid text primary key, report text, vector text)")
    for uid, group in jobs.items():
        report, scores = {}, {}
        invalid = []
        for domain, (items, body) in group.items():
            attempt = f"{PREFIX}{uid}/{domain}"
            reply = fetch(db, attempt, body, key)
            try:
                entries, values = validate_domain(sources[uid], items, reply)
            except ValueError as error:
                invalid.append(domain)
                print(uid, "domain", domain, "saved for diagnosis:", error, flush=True)
                continue
            report.update(entries)
            scores.update(values)
            with db:
                db.execute("update attempts set state='recorded' where uid=? and stage=2", (attempt,))
            print(uid, "domain", domain, "scored", len(reply["supported"]), "of", len(items), flush=True)
        if invalid:
            print(uid, "held for offline diagnosis of domains", invalid)
            continue
        held, vector = pilot.evaluate(sources[uid], labels, scores)
        with db:
            db.execute("insert or ignore into evidence_domains_v1 values(?,?,?)",
                       (uid, json.dumps(report), json.dumps(vector) if vector is not None else None))
        print(uid, len(report) - len(held), "scored;", len(held), "need review")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--execute-free-tier", action="store_true")
    args = parser.parse_args()
    sources = pilot.load_sources()
    labels = pilot.regen.taxonomy()
    jobs = plan(sources, labels)
    if not args.execute_free_tier:
        for uid, group in jobs.items():
            scores = {}
            for items, body in group.values():
                data = json.loads(json.loads(body)["contents"][0]["parts"][0]["text"])
                assert data == {"description": sources[uid]["values_description"], "items": items}
                rows = [dict(id=k, evidence="direct", score=75, reason="", quote=data["description"][:40])
                        for k in items]
                _, values = validate_domain(sources[uid], items, {"supported": rows, "needs_review": []})
                scores.update(values)
            assert pilot.evaluate(sources[uid], labels, scores)[1] is not None
            scores[next(iter(scores))] = "needs_review"
            assert pilot.evaluate(sources[uid], labels, scores)[1] is None
            print(uid, len(group), "requests,", len(scores), "items rehearsed")
        return
    key = os.environ.get("ISR_FREE_GEMINI_KEY") or getpass.getpass("Free-project Gemini key (hidden): ")
    if not key:
        raise SystemExit("Missing key")
    ledger = pilot.BASE / "values-regeneration/progress.sqlite"
    with closing(sqlite3.connect(ledger.as_uri() + "?mode=rw", uri=True)) as db:
        run(db, sources, labels, jobs, key)


if __name__ == "__main__":
    main()
