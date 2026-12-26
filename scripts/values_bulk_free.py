"""Free-project bulk Step 2 generation. Default mode checks local inputs only."""
import argparse
from collections import Counter
from contextlib import closing, contextmanager
import getpass
import hashlib
import http.client
import json
import socket
import ssl
import sqlite3
import time

from analyze_values_coverage import recover
import values_coverage30 as coverage
from values_coverage30 import pilot
import regenerate_values as regen

MODEL = "gemini-3.1-flash-lite"
PREFIX = "bulk31-v1/"
TIMEOUT_COOLDOWN = 15 * 60
SCOPE = "f1b074b54bb5e93079acb596346bbb9f225843cadb068ef52269c7de7f4d1519"
LEDGER = pilot.BASE / "values-regeneration/progress.sqlite"


def inventory():
    excluded = set(coverage.select()) | set("312 1578 2991 4145 5295 7267".split())
    ids = sorted(set(coverage.POOL.read_text().split()) - excluded, key=int)
    if hashlib.sha256(" ".join(ids).encode()).hexdigest() != SCOPE:
        raise ValueError("bulk scope drift")
    sources = pilot.load_sources(set(ids))
    return {uid: sources[uid] for uid in ids}


def jobs(uid, source, labels):
    for attempt, items, body in coverage.requests({uid: source}, labels):
        yield PREFIX + attempt.removeprefix(coverage.PREFIX), items, body


def remaining(db, cap):
    cutoff = time.time() - 86400
    used = sum(db.execute("select count(*) from " + table + " where sent>=?", (cutoff,)).fetchone()[0]
               for table in ("attempts", "previous_attempts"))
    return max(0, cap - used)


def check_plan(db, sources, labels, live):
    if db.execute("select hash from source_manifest").fetchall() != [(pilot.MANIFEST_HASH,)]:
        raise ValueError("wrong quota ledger")
    digest = hashlib.sha256(MODEL.encode())
    count = max_body_bytes = 0
    for uid, source in sources.items():
        for attempt, items, body in jobs(uid, source, labels):
            digest.update(attempt.encode() + body)
            count += 1
            max_body_bytes = max(max_body_bytes, len(body))
    if count != 23907 or len(sources) != 2522:
        raise ValueError("domain scope drift")
    if live:
        with db:
            db.execute("create table if not exists bulk31_plan(id integer primary key, digest text)")
            db.execute("insert or ignore into bulk31_plan values(1,?)", (digest.hexdigest(),))
            db.execute("create table if not exists bulk31_profiles(uid text primary key, state text, vector text, findings text)")
    if db.execute("select 1 from sqlite_master where name='bulk31_plan'").fetchone():
        if db.execute("select digest from bulk31_plan where id=1").fetchone() != (digest.hexdigest(),):
            raise ValueError("bulk request plan changed")
        print("Profiles:", dict(db.execute("select state,count(*) from bulk31_profiles group by state")))
    print(len(sources), "profiles,", count, "domains. Attempts:",
          dict(db.execute("select state,count(*) from attempts where uid like ? group by state", (PREFIX+"%",))))
    return max_body_bytes


def assemble(source, labels, scores):
    domains = source["core_values"]["domains"]
    expected = {k for k in labels if domains[int(k.split(".")[0])-1] is not None}
    if scores.keys() != expected:
        raise ValueError("incomplete evidence")
    groups = [[scores.get(k) for k in labels if k.startswith(f"{i}.")] for i in range(1, 11)]
    result = {k: source[k] for k in ("conflict_resolution", "contextual_shifts")}
    result["core_values"] = {"domains": domains, "items": groups}
    return regen.finalize(2, source, result, source["meta"]["gl_cs"], explicit_nulls=True)


def request_timed_out(error):
    return (isinstance(error, TimeoutError)
            or getattr(error, "winerror", None) in {121, 10060}
            or str(error) in {"provider HTTP 408", "provider HTTP 504"})


def isolated_failure(error):
    return (isinstance(error, (ConnectionError, http.client.IncompleteRead,
                               json.JSONDecodeError, UnicodeDecodeError))
            or (isinstance(error, ValueError) and str(error) in {
                "provider HTTP 500", "provider HTTP 502",
                "response size", "incomplete response",
            }))


def transient_network(error):
    return (isinstance(error, (socket.gaierror, http.client.RemoteDisconnected))
            or isinstance(error, OSError) and getattr(error, "winerror", None)
            in {64, 121, 1231, 10050, 10051, 10052, 10053, 10054, 10060, 10065, 11001, 11002})


def failure_category(error):
    if isinstance(error, ValueError) and str(error) in {
        f"provider HTTP {n}" for n in (400, 401, 403, 408, 429, 500, 502, 503, 504)
    }:
        return str(error)
    if transient_network(error):
        return "network"
    return type(error).__name__


def uncertainty_limit(db, day):
    if db.execute("select 1 from sqlite_master where type='table' and name='bulk31_timeouts'").fetchone():
        finished = db.execute("select max(finished) from bulk31_timeouts").fetchone()[0]
        if finished is not None:
            resume_at = finished + TIMEOUT_COOLDOWN
            if time.time() < resume_at:
                return "Cooling down after request timeout"
            if day.checked_at is None or day.checked_at < resume_at:
                return "Refresh Free quota after timeout cooldown"
    # Ignore service rejections between failures. Successful responses reset the streak.
    recent = db.execute("select state,sent from attempts where uid like ? and sent>=? "
                        "order by sent desc,rowid desc limit 2", (PREFIX + "%", day.start)).fetchall()
    if (len(recent) == 2 and all(row[0] == "http503" for row in recent)
            and time.time() - recent[0][1] < 900):
        return "Cooling down service outage"
    states = [row[0] for row in db.execute(
        "select state from attempts where uid like ? and sent>=? and sent<? "
        "and state in ('uncertain','recorded','needs_review') order by sent desc,rowid desc",
        (PREFIX + "%", day.start, day.end))]
    if states.count("uncertain") >= 5:
        return "Daily uncertainty limit"
    if states[:2] == ["uncertain", "uncertain"]:
        latest = db.execute("select max(sent) from attempts where uid like ? and state='uncertain'",
                            (PREFIX + "%",)).fetchone()[0]
        if time.time() - latest < 900:
            return "Cooling down repeated interruptions"
    return None


def quarantine(db, uid, findings, identity, reason):
    findings[identity] = reason
    db.execute("insert into bulk31_profiles values(?, 'needs_review', null, ?)",
               (uid, json.dumps(findings)))


def run(db, sources, labels, limit, cap, key, *, request_day=None, report=None):
    if request_day and (stop := uncertainty_limit(db, request_day)):
        return stop
    last_activity = time.time()
    sent = 0
    totals = Counter()
    for uid, source in sources.items():
        if db.execute("select 1 from bulk31_profiles where uid=?", (uid,)).fetchone():
            continue
        scores, findings = {}, {}
        held = False
        quarantined = False
        for attempt, items, body in jobs(uid, source, labels):
            for suffix in ("", "/retry"):
                # Retain rejected reservations when a new allowance can resume the domain.
                identity = attempt + suffix
                prior = db.execute("select state from attempts where uid=? and stage=2", (identity,)).fetchone()
                if prior == ("quota",):
                    with db:
                        db.execute("begin immediate")
                        stamp = db.execute("select sent from attempts where uid=? and stage=2", (identity,)).fetchone()[0]
                        now = time.time()
                        if request_day is not None and not request_day.start <= now < request_day.end:
                            raise SystemExit("Request day ended. Refresh the Free quota.")
                        cutoff = request_day.start if request_day is not None else now - 86400
                        if stamp >= cutoff:
                            raise SystemExit("Provider quota stop. Wait for a new allowance.")
                        db.execute("insert into previous_attempts select * from attempts where uid=? and stage=2",
                                   (identity,))
                        db.execute("delete from attempts where uid=? and stage=2", (identity,))
                    prior = None
                if prior == ("http503",):
                    continue
                saved = db.execute("select payload from evidence_replies where attempt=?", (identity,)).fetchone()
                if saved:
                    reply = regen.audit.parse(saved[0])
                elif prior:
                    if request_day and prior[0] in ("uncertain", "reserved"):
                        with db:
                            db.execute("update attempts set state='uncertain' where uid=? and stage=2", (identity,))
                            quarantine(db, uid, findings, identity, prior[0])
                        quarantined = True
                        break
                    findings[identity] = prior[0]
                    held = True
                    break
                else:
                    if request_day and time.time() - last_activity > 180:
                        return "Long interruption, refresh quota next tick"
                    if sent >= limit or not regen.reserve(
                            db, identity, 2, MODEL, cap, 4.5, request_day=request_day):
                        print("Request allowance reached.", sent, "new reservations", dict(totals))
                        return
                    sent += 1
                    started = time.time()
                    try:
                        reply, metadata = regen.generate(MODEL, key, body)
                    except Exception as error:
                        reason = str(error)
                        if request_day and request_timed_out(error):
                            with db:
                                quarantine(db, uid, findings, identity, "timeout")
                                db.execute("update attempts set state='timeout' where uid=? and stage=2", (identity,))
                                db.execute("create table if not exists bulk31_timeouts("
                                           "attempt text primary key, finished real not null)")
                                db.execute("insert into bulk31_timeouts values(?,?)", (identity, time.time()))
                            if report:
                                report("Request failure " + failure_category(error))
                            return "Cooling down after request timeout"
                        state = "http503" if reason == "provider HTTP 503" else "uncertain"
                        if reason == "provider HTTP 429":
                            state = "quota"
                        interrupted = (time.time() - started > 180 and isinstance(error, OSError)
                                       and not isinstance(error, ssl.SSLError))
                        isolate = request_day and state == "uncertain" and (
                            isolated_failure(error) or transient_network(error)
                            or interrupted)
                        with db:
                            if isolate:
                                quarantine(db, uid, findings, identity, state)
                            db.execute("update attempts set state=? where uid=? and stage=2", (state, identity))
                        if report:
                            report("Request failure " + failure_category(error))
                        if isolate and (transient_network(error) or time.time() - started > 180):
                            return "Network or sleep interruption, refresh quota next tick"
                        if isolate:
                            quarantined = True
                            break
                        if state == "http503":
                            if request_day and suffix:
                                return "Cooling down service outage"
                            time.sleep(20)
                            continue
                        raise SystemExit(f"{identity} stopped: {state}. Reservation retained.") from None
                    last_activity = started
                    usage = {k: v for k, v in metadata.items() if k.endswith("TokenCount") and type(v) is int}
                    totals.update(usage)
                    with db:
                        db.execute("insert into evidence_replies values(?,?)", (identity, json.dumps(reply)))
                        db.execute("update attempts set usage=? where uid=? and stage=2", (json.dumps(usage), identity))
                try:
                    fixes = recover(source, reply)
                    scores.update(coverage.validate(source, items, reply))
                    if fixes:
                        findings[identity] = fixes
                    state = "recorded"
                except (ValueError, TypeError, KeyError, AttributeError):
                    held = True
                    findings[identity] = "invalid evidence"
                    state = "needs_review"
                with db:
                    db.execute("update attempts set state=? where uid=? and stage=2", (state, identity))
                break
            else:
                held = True
                findings[attempt] = "503 retries exhausted"
            if quarantined:
                break
        if quarantined:
            if stop := uncertainty_limit(db, request_day):
                return stop
            continue
        vector = None if held else assemble(source, labels, scores)
        status = "needs_review" if held else "candidate"
        with db:
            db.execute("insert or ignore into bulk31_profiles values(?,?,?,?)",
                       (uid, status, json.dumps(vector) if vector else None, json.dumps(findings)))
        print(uid, status, sent, "new reservations", flush=True)
    print("Finished", sent, "new reservations", dict(totals))


@contextmanager
def execution_lock(live):
    if not live:
        yield
        return
    import msvcrt
    with LEDGER.with_suffix(".bulk.lock").open("a+b") as handle:
        handle.seek(0)
        try:
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError:
            raise SystemExit("Another bulk runner is active or the drive cannot lock the ledger.") from None
        try:
            yield
        finally:
            handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--execute-free-tier", action="store_true", help="Confirm the key belongs to a Free project")
    parser.add_argument("--max-requests", type=int, choices=range(1, 501), metavar="1..500", default=1)
    parser.add_argument("--rolling-cap", type=int, choices=range(1, 501), metavar="1..500", default=500)
    args = parser.parse_args()
    sources, labels = inventory(), regen.taxonomy()
    mode = "rw" if args.execute_free_tier else "ro"
    with execution_lock(args.execute_free_tier), closing(sqlite3.connect(LEDGER.as_uri() + "?mode=" + mode, uri=True)) as db:
        check_plan(db, sources, labels, args.execute_free_tier)
        available = remaining(db, args.rolling_cap)
        print("Shared rolling allowance remaining:", available, flush=True)
        if not args.execute_free_tier or not available:
            return
        if db.execute("select count(*) from bulk31_profiles").fetchone()[0] == len(sources):
            print("All profiles accounted for.")
            return
        key = getpass.getpass("Enter a verified Free project key only (hidden): ").strip()
        if not key:
            raise SystemExit("Missing credential")
        run(db, sources, labels, args.max_requests, args.rolling_cap, key)


if __name__ == "__main__":
    main()
