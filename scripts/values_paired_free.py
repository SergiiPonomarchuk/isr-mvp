"""One approved PR153 run inside the scheduled Free worker. No standalone dispatch."""
from copy import deepcopy
from hashlib import sha256
import json
import secrets
import time

import values_source_replay as replay

bulk = replay.bulk
DIGEST = "04ae30bea7f31ef3d6ed93c304dc42e1c737b297582b46180468aa0e769d5d9f"
PREFIX = "paired153/"
MARKER = "paired153.ready"


def prepare(sources, labels):
    jobs = []
    manifest = sha256()
    for i, (uid, domain) in enumerate(replay.PAIRS):
        items, base = next((items, body) for name, items, body in bulk.jobs(uid, sources[uid], labels)
                           if name == f"{bulk.PREFIX}{uid}/{domain}")
        numbered = replay.numbered_body(sources[uid], items, base)
        for arm in (i % 2, 1 - i % 2):
            body = (base, numbered)[arm]
            manifest.update(sha256(body).digest())
            jobs.append((i, arm, body, base, items))
    if (len(jobs) != 12 or manifest.hexdigest() != DIGEST
            or bulk.MODEL != "gemini-3.1-flash-lite"):
        raise ValueError("pilot plan drift")
    return jobs


def render(source, job, raw):
    _, arm, body, base, items = job
    if arm:
        resolved, scores = replay.resolve(source, items, base, sha256(body).hexdigest(), raw)
        return resolved, scores, True
    reply = deepcopy(raw)
    for row in reply["supported"]:
        if row.get("evidence") == "direct" and row.get("reason") != "":
            raise ValueError("unexpected direct reason")
    try:
        return reply, bulk.coverage.validate(source, items, reply), True
    except ValueError as exc:
        if str(exc) != "quotation absent from source":
            raise
    reply, _ = replay.repair(source, raw)
    return reply, bulk.coverage.validate(source, items, reply), False


def run_once(root, db, sources, labels, day, key, log):
    marker = root / MARKER
    if not marker.is_file():
        return
    now = time.time()
    if day.remaining(db, now) < 12 or day.end - now < 1800:
        log("Paired pilot deferred for next eligible window")
        return
    if (marker.read_text(encoding="ascii").strip() != DIGEST
            or marker.with_suffix(".spent").exists()
            or db.execute("select 1 from attempts where uid like ?", (PREFIX+"%",)).fetchone()):
        raise SystemExit("Pilot authorization conflict")
    jobs = prepare(sources, labels)
    with db:
        db.execute("""create table if not exists paired153(
            id text primary key, digest text, blind integer, payload text, elapsed_ms integer)""")
    marker.rename(marker.with_suffix(".spent"))
    log("Paired pilot started under shared Free limit")
    flips = [secrets.randbits(1) for _ in replay.PAIRS]
    previous = now
    for n, job in enumerate(jobs):
        i, arm, body, _, _ = job
        identity = PREFIX + str(n)
        if time.time() - previous > 180 or not bulk.regen.reserve(
                db, identity, 2, bulk.MODEL, 500, 4.5, request_day=day):
            return "Paired pilot stopped before dispatch"
        start = time.time()
        if start - previous > 180 or not day.start <= start < day.end:
            return "Paired pilot stopped after interruption"
        previous = start
        try:
            raw, metadata = bulk.regen.generate(bulk.MODEL, key, body)
        except Exception as error:
            category = bulk.failure_category(error)
            state = "quota" if category == "provider HTTP 429" else "uncertain"
            with db:
                db.execute("update attempts set state=? where uid=? and stage=2", (state, identity))
            log("Paired pilot stopped " + category)
            if (state == "quota" or bulk.request_timed_out(error) or bulk.isolated_failure(error)
                    or bulk.transient_network(error) or category == "provider HTTP 503"):
                return "Paired pilot incomplete, no retry"
            raise SystemExit("Pilot authorization or unexpected failure") from None
        elapsed = round((time.time() - start) * 1000)
        usage = {k: v for k, v in metadata.items() if k.endswith("TokenCount") and type(v) is int}
        with db:
            db.execute("insert into paired153 values(?,?,?,?,?)", (
                identity, sha256(body).hexdigest(), arm ^ flips[i], json.dumps(raw), elapsed))
            db.execute("update attempts set state='recorded',usage=? where uid=? and stage=2",
                       (json.dumps(usage), identity))
        if elapsed > 180000:
            return "Paired pilot interrupted, refresh admission"
    log("Paired pilot complete, 12 replies ready for blinded review")
