"""One-shot transport for the pinned six-case Contribution pilot."""
import argparse
from contextlib import closing
from datetime import datetime, timezone
import getpass
import http.client
from pathlib import Path
import re
import sqlite3
import sys
import time

import contribution_assisted_offline as A
import prepare_contribution_free_pilot as Pilot
import prepare_contribution_question_contract as Contract
from contribution_trial import digest, parse, require
from contribution_trial_request import encode
from run_contribution_assisted_offline import RULE_SUMMARY

HOST = "generativelanguage.googleapis.com"
RESPONSE_LIMIT = 262144
TIMEOUT = 60


class StopPilot(ValueError):
    pass


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def admissible(verification, manifest):
    """Consume the independently checked project/quota evidence for this exact run."""
    A.exact(verification, ("project", "project_number", "tier", "billing_enabled", "remaining_rpd", "available_rpm",
                           "available_tpm", "checked_at", "source", "manifest_pin"), "verification_fields")
    require(isinstance(verification["project"], str) and re.fullmatch(r"[a-z0-9-]{6,40}", verification["project"]),
            "project")
    require(isinstance(verification["project_number"], str) and verification["project_number"].isdigit(),
            "project_number")
    require(verification["tier"] == "Free" and verification["billing_enabled"] is False, "free_project")
    pin = Pilot.Replay.hashed(manifest)
    require(pin in (Pilot.MANIFEST_PIN, Pilot.REVISION_PIN, Contract.PIN, Contract.LOCAL_IDS_PIN, Contract.MEASUREMENT_PIN) and verification["manifest_pin"] == pin and
            verification["source"] in {"ai_studio", "cloud_current_usage"}, "verification_source")
    checked = datetime.fromisoformat(verification["checked_at"])
    require(checked.tzinfo is not None and 0 <= (datetime.now(timezone.utc)-checked).total_seconds() <= 300,
            "stale_verification")
    # Every UTF-8 byte is covered by the conservative local allowance. This is not a token count.
    peak_rpm = 60 // manifest["minimum_seconds_between_starts"] + 1
    conservative_tpm = max(row["bytes"] for row in manifest["bodies"]) * peak_rpm
    for field, needed in (("remaining_rpd", manifest["maximum_total_requests"]),
                          ("available_rpm", peak_rpm), ("available_tpm", conservative_tpm)):
        actual = verification[field]
        require(type(actual) is int and actual >= needed, "insufficient_" + field)


def send_once(body, key):
    connection = http.client.HTTPSConnection(HOST, timeout=TIMEOUT)
    try:
        connection.request("POST", Pilot.ENDPOINT, body=body,
                           headers={"x-goog-api-key": key, "Content-Type": "application/json"})
        response = connection.getresponse()
        if response.status != 200:
            return response.status, None
        content = response.read(RESPONSE_LIMIT + 1)
        require(len(content) <= RESPONSE_LIMIT, "response_size")
        return response.status, content
    finally:
        connection.close()


def metadata(raw):
    envelope = parse(raw)
    require(type(envelope) is dict, "provider_shape")
    model = envelope.get("modelVersion")
    require(isinstance(model, str) and re.fullmatch(re.escape(Pilot.MODEL) + r"(?:-[0-9]{3})?", model),
            "model_version")
    usage = envelope.get("usageMetadata")
    require(type(usage) is dict, "usage_missing")
    allowed = ("promptTokenCount", "candidatesTokenCount", "thoughtsTokenCount", "totalTokenCount",
               "cachedContentTokenCount", "toolUsePromptTokenCount")
    counts = {k:usage[k] for k in allowed if k in usage}
    require(all(type(x) is int and x >= 0 for x in counts.values()) and
            counts.get("promptTokenCount", 0) > 0 and counts.get("totalTokenCount", 0) >= counts["promptTokenCount"] and
            not counts.get("cachedContentTokenCount") and not counts.get("toolUsePromptTokenCount") and
            counts.get("candidatesTokenCount", 0) + counts.get("thoughtsTokenCount", 0) <= Pilot.CONFIG["maxOutputTokens"],
            "usage_unexpected")
    candidates = envelope.get("candidates", [])
    require(type(candidates) is list and len(candidates) <= 1, "candidate_count")
    if not candidates:
        return model, counts, "NO_CANDIDATE", None
    candidate = candidates[0]
    require(type(candidate) is dict, "candidate_shape")
    reason = candidate.get("finishReason")
    require(isinstance(reason, str) and re.fullmatch(r"[A-Z_]{1,40}", reason), "finish_reason")
    content = candidate.get("content") or {}
    require(type(content) is dict, "candidate_content")
    parts = content.get("parts", [])
    require(type(parts) is list and all(type(p) is dict and type(p.get("text")) is str and
                                        p.get("thought", False) is False for p in parts), "candidate_parts")
    return model, counts, reason, "".join(p["text"] for p in parts) or None


def initialize(db, verification):
    db.execute("pragma synchronous=full")
    with db:
        db.execute("create table admission (manifest text not null, project text not null, proof text not null, runner text not null)")
        db.execute("""create table attempts (case_id text primary key, request_sha text not null,
                   state text not null, started text, ended text, http integer,
                   model text, usage text, finish text, raw_output text, worksheet text, error text)""")
        db.execute("insert into admission values (?,?,?,?)",
                   (verification["manifest_pin"], verification["project"], encode(verification).decode(), digest(Path(__file__).read_bytes())))


def run(db, labels, bodies, manifest, verification, key, send=send_once, delay=time.sleep):
    admissible(verification, manifest)
    require(tuple(bodies) == Pilot.CASE_IDS and len(bodies) == manifest["maximum_total_requests"], "case_order")
    require([(name, digest(data["body"])) for name, data in bodies.items()] ==
            [(row["case"], row["sha256"]) for row in manifest["bodies"]], "pinned_body")
    pin = verification["manifest_pin"]
    local_measurements = pin == Contract.MEASUREMENT_PIN
    local_ids = local_measurements or pin == Contract.LOCAL_IDS_PIN
    contract = local_ids or pin == Contract.PIN
    initialize(db, verification)
    with db:
        db.executemany("insert into attempts(case_id,request_sha,state) values (?,?,'unrun')",
                       [(name,digest(data["body"])) for name,data in bodies.items()])
    for ix, (name, data) in enumerate(bodies.items()):
        if ix:
            delay(manifest["minimum_seconds_between_starts"])
        with db:
            changed = db.execute("update attempts set state='reserved', started=? where case_id=? and state='unrun'",
                                 (now(),name)).rowcount
            require(changed == 1, "reservation")
        try:
            status, raw = send(data["body"], key)
        except Exception as error:
            with db:
                db.execute("update attempts set state='stopped',ended=?,error=? where case_id=?",
                           (now(), type(error).__name__, name))
            raise StopPilot("transport_or_response_size:" + name) from None
        with db:
            db.execute("update attempts set http=?,ended=? where case_id=?", (status,now(),name))
        if status != 200:
            with db:
                db.execute("update attempts set state='stopped',error=? where case_id=?", ("http_" + str(status),name))
            raise StopPilot(f"http_{status}:{name}")
        try:
            require(key.encode() not in raw, "credential_echo")
            model, usage, finish, output = metadata(raw)
        except (ValueError, TypeError, KeyError) as error:
            # Preserve the synthetic first envelope (including partial usage) on protocol failures.
            with db:
                db.execute("update attempts set state='stopped',error=?,raw_output=? where case_id=?",
                           (str(error) if str(error).replace("_", "").isalnum() else "provider_protocol",
                            None if key.encode() in raw else raw.decode("utf8",errors="replace"), name))
            raise StopPilot("provider_metadata:" + name) from None
        with db:
            db.execute("update attempts set model=?,usage=?,finish=?,raw_output=? where case_id=?",
                       (model,encode(usage).decode(),finish,output,name))
        if finish != "STOP" or output is None:
            with db:
                db.execute("update attempts set state='failed',error='finish_or_empty' where case_id=?", (name,))
            print(name, "failed", finish, flush=True)
            continue
        try:
            if contract:
                sheet = Contract.worksheet(data["case"], labels, data["rubric_hash"], output.encode(),
                                           local_ids=local_ids, local_measurements=local_measurements)
            else:
                sheet = A.worksheet(data["case"], labels, RULE_SUMMARY, data["rubric_hash"], output.encode())
        except (ValueError, TypeError) as error:
            reason = str(error)
            is_binding = reason == "request_binding"
            code = reason if re.fullmatch(r"[a-z_]{1,48}",reason) else "invalid_worksheet"
            with db:
                db.execute("update attempts set state=?,error=? where case_id=?",
                           ("stopped" if is_binding else "failed",code,name))
            if is_binding:
                raise StopPilot("request_binding:" + name) from None
            print(name, "failed", code, flush=True)
            continue
        with db:
            db.execute("update attempts set state='worksheet',worksheet=? where case_id=?",
                       (encode(sheet).decode(),name))
        print(name, sheet["status"], flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--verification", type=Path, required=True)
    cli.add_argument("--ledger", type=Path, required=True)
    cli.add_argument("--execute-free-pilot", action="store_true", required=True)
    cli.add_argument("--local-measurement-questions", action="store_true", required=True,
                     help="Use only the local measurement-question manifest authorized for this pilot")
    args = cli.parse_args()
    labels, bodies, manifest = Contract.prepare_measurements()
    verification = parse(args.verification.read_bytes())
    admissible(verification, manifest)
    require(not args.ledger.exists(), "ledger_already_exists")
    if sys.stdin.isatty():
        key = getpass.getpass("Verified Free project Gemini key (hidden): ").strip()
    else:
        key = sys.stdin.readline().strip()
    require(re.fullmatch(r"[A-Za-z0-9_-]{25,120}", key), "credential")
    # Exclusive file creation prevents concurrent or resumed execution of this run.
    with args.ledger.open("xb"):
        pass
    with closing(sqlite3.connect(args.ledger)) as db:
        try:
            run(db, labels, bodies, manifest, verification, key)
        except StopPilot as error:
            raise SystemExit(str(error)) from None


if __name__ == "__main__":
    main()
