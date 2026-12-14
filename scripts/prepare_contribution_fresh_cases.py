"""Rebuild pinned fresh case bodies and rehearse their worksheet flow offline."""
import argparse
import json
from pathlib import Path

import prepare_contribution_question_contract as Contract
from contribution_trial import TASKS, digest, parse, require
from contribution_trial_request import encode
from run_contribution_assisted_offline import file_digest, hashed, load

FIXTURES = TASKS / "Contribution-fresh-case-fixtures"
REFERENCE = TASKS / "Contribution-fresh-case-review.md"
CASE_IDS = ("F01", "F02", "F03", "F04", "F05", "F06")
MANIFEST_PIN = "e5e6b782ef91e5824e66f671ac12fe8ac6c775c628a9d10ca406e3369155d1d8"

REVISION_PIN = "96ff4f976b28a46b85b610b22b3f02b39ada38b0ebc34c84a0abceca66be3aba"
ARCHIVE_PIN = "76787ea719bb317cd763aa711d8ac86a47d0c41a4c26f3289aafe4a0bb1227c5"


def build(*, revision=False):
    labels, regression, _ = Contract.prepare_measurements()
    rubric_hash = regression["P01"]["rubric_hash"]
    cases = load(FIXTURES / "cases.json")["cases"]
    require(tuple(case["case_id"] for case in cases) == CASE_IDS, "fresh_case_order")
    for field in ("event_id", "issue_id"):
        require(len({case[field] for case in cases}) == len(CASE_IDS), "duplicate_" + field)
        require({case[field] for case in cases}.isdisjoint(
            row["case"][field] for row in regression.values()), "reused_" + field)
    bodies = {case["case_id"]: Contract.request(case, labels, rubric_hash, local_ids=True,
                                               local_measurements=True, fresh_evidence=revision) for case in cases}
    manifest = {
        "version": "contribution-fresh-case-preview-1",
        "worksheet_contract": Contract.MEASUREMENT_VERSION,
        "model": Contract.Pilot.MODEL,
        "route": Contract.Pilot.ENDPOINT,
        "execution_approved": False,
        "independent_review_complete": False,
        "maximum_total_requests": 6,
        "maximum_paid_usd": 0,
        "maximum_retries": 0,
        "maximum_probe_requests": 0,
        "maximum_fallback_requests": 0,
        "minimum_seconds_between_starts": 21,
        "maximum_request_body_bytes": Contract.Pilot.MAX_BODY_BYTES,
        "max_output_tokens_per_request": Contract.Pilot.CONFIG["maxOutputTokens"],
        "inputs_sha256": file_digest(FIXTURES / "cases.json"),
        "proposed_reviewer_reference_sha256": file_digest(REFERENCE),
        "mock_replies_sha256": file_digest(FIXTURES / "mock-replies.json"),
        "canonical_taxonomy_sha256": hashed(labels),
        "rubric_hash": rubric_hash,
        "bodies": [
            {"case": key, "bytes": len(row["body"]), "sha256": digest(row["body"]),
             "request_hash": row["binding"]}
            for key, row in bodies.items()
        ],
    }
    if revision:
        manifest.update(version="contribution-fresh-evidence-preview-1",
                        worksheet_contract=Contract.FRESH_EVIDENCE_VERSION,
                        previous_manifest_pin=MANIFEST_PIN, guidance_sha256=digest(
                            Contract.FRESH_EVIDENCE_PROMPT.encode("utf8")))
    return labels, bodies, manifest


def prepare(*, revision=False):
    labels, bodies, manifest = build(revision=revision)
    filename, pin = ("evidence-guidance-manifest.json", REVISION_PIN) if revision else ("manifest.json", MANIFEST_PIN)
    saved = load(FIXTURES / filename)
    require(hashed(saved) == pin and manifest == saved, "fresh_manifest_pin")
    return labels, bodies, manifest


def rehearse(labels, bodies, manifest, mock_transport, mock_delay, *, revision=False):
    """Run the capped sequence against an in-memory mock, with a simulated delay."""
    require(hashed(manifest) == (REVISION_PIN if revision else MANIFEST_PIN), "fresh_manifest_pin")
    require(tuple(bodies) == CASE_IDS and len(bodies) == manifest["maximum_total_requests"],
            "fresh_request_cap")
    for pin in manifest["bodies"]:
        wire = bodies[pin["case"]]["body"]
        require(len(wire) == pin["bytes"] and digest(wire) == pin["sha256"], "fresh_body_pin")
    worksheets = []
    for index, (case_id, row) in enumerate(bodies.items()):
        if index:
            mock_delay(manifest["minimum_seconds_between_starts"])
        raw = mock_transport(case_id, row["body"])
        worksheets.append(Contract.worksheet(row["case"], labels, row["rubric_hash"], raw,
                                             local_ids=True, local_measurements=True, fresh_evidence=revision))
    return worksheets


def audit(*, revision=False):
    labels, bodies, manifest = prepare(revision=revision)
    replies = load(FIXTURES / "mock-replies.json")
    require(set(replies) == set(CASE_IDS), "mock_case_set")
    calls, delays = [], []

    def send_mock(case_id, body):
        envelope = parse(parse(body)["contents"][0]["parts"][0]["text"])
        calls.append(case_id)
        return encode({**replies[case_id], "request_hash": envelope["request_hash"]})

    worksheets = rehearse(labels, bodies, manifest, send_mock, delays.append, revision=revision)
    return {
        "manifest_pin": hashed(manifest),
        "independent_review_complete": manifest["independent_review_complete"],
        "mocked_requests": calls,
        "simulated_delays_seconds": delays,
        "provider_requests": 0,
        "provider_tokens": 0,
        "provider_cost_usd": 0,
        "worksheets": worksheets,
    }


def replay_archive(path):
    """Rebind exact archived candidate copies for an offline parser comparison."""
    archive = load(path)
    require(hashed(archive) == ARCHIVE_PIN, "fresh_first_response_archive_pin")
    baseline_labels, baseline, _ = prepare()
    labels, bodies, manifest = prepare(revision=True)
    attempts = archive["attempts"]
    require(tuple(attempt["case_id"] for attempt in attempts) == CASE_IDS, "fresh_archive_case_order")
    cases = []
    for attempt in attempts:
        case_id = attempt["case_id"]
        original = baseline[case_id]
        raw = attempt["candidate_text"].encode("utf8")
        require(attempt["request_sha"] == digest(original["body"]), "fresh_archive_body_pin")
        verified = Contract.worksheet(original["case"], baseline_labels, original["rubric_hash"], raw,
                                      local_ids=True, local_measurements=True)
        require(verified == attempt["worksheet"], "fresh_archive_worksheet")
        revised = bodies[case_id]
        rebound = {**parse(raw), "request_hash": revised["binding"]}
        sheet = Contract.worksheet(revised["case"], labels, revised["rubric_hash"], encode(rebound),
                                   local_ids=True, local_measurements=True, fresh_evidence=True)
        require(sheet == {**verified, "request_hash": revised["binding"], "response": rebound},
                "fresh_archive_replay_changed")
        cases.append({key: sheet[key] for key in (
            "case_id", "status", "flags", "review_questions", "review_required", "response")})
    return {"archive_pin": ARCHIVE_PIN, "manifest_pin": hashed(manifest), "cases": cases,
            "provider_requests": 0, "provider_tokens": 0, "provider_cost_usd": 0}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    view = cli.add_mutually_exclusive_group()
    view.add_argument("--body", choices=CASE_IDS, help="Print a pinned request body")
    view.add_argument("--mock", action="store_true", help="Print the six local mock worksheets")
    view.add_argument("--replay-first", type=Path, help="Compare archived first responses offline")
    cli.add_argument("--revision", action="store_true", help="Inspect the revised evidence guidance")
    args = cli.parse_args()
    if args.replay_first:
        print(json.dumps(replay_archive(args.replay_first), indent=2))
    elif args.mock:
        print(json.dumps(audit(revision=args.revision), indent=2))
    else:
        _, bodies, manifest = prepare(revision=args.revision)
        if args.body:
            print(bodies[args.body]["body"].decode("utf8"))
        else:
            print(json.dumps({"manifest_pin": hashed(manifest), **manifest}, indent=2))


if __name__ == "__main__":
    main()
