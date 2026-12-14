"""Rebuild pinned fresh case bodies and rehearse their worksheet flow offline."""
import argparse
import json

import prepare_contribution_question_contract as Contract
from contribution_trial import TASKS, digest, parse, require
from contribution_trial_request import encode
from run_contribution_assisted_offline import file_digest, hashed, load

FIXTURES = TASKS / "Contribution-fresh-case-fixtures"
REFERENCE = TASKS / "Contribution-fresh-case-review.md"
CASE_IDS = ("F01", "F02", "F03", "F04", "F05", "F06")
MANIFEST_PIN = "e5e6b782ef91e5824e66f671ac12fe8ac6c775c628a9d10ca406e3369155d1d8"


def build():
    labels, regression, _ = Contract.prepare_measurements()
    rubric_hash = regression["P01"]["rubric_hash"]
    cases = load(FIXTURES / "cases.json")["cases"]
    require(tuple(case["case_id"] for case in cases) == CASE_IDS, "fresh_case_order")
    for field in ("event_id", "issue_id"):
        require(len({case[field] for case in cases}) == len(CASE_IDS), "duplicate_" + field)
        require({case[field] for case in cases}.isdisjoint(
            row["case"][field] for row in regression.values()), "reused_" + field)
    bodies = {case["case_id"]: Contract.request(case, labels, rubric_hash, local_ids=True,
                                               local_measurements=True) for case in cases}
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
    return labels, bodies, manifest


def prepare():
    labels, bodies, manifest = build()
    saved = load(FIXTURES / "manifest.json")
    require(hashed(saved) == MANIFEST_PIN and manifest == saved, "fresh_manifest_pin")
    return labels, bodies, manifest


def rehearse(labels, bodies, manifest, mock_transport, mock_delay):
    """Run the capped sequence against an in-memory mock, with a simulated delay."""
    require(hashed(manifest) == MANIFEST_PIN, "fresh_manifest_pin")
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
                                             local_ids=True, local_measurements=True))
    return worksheets


def audit():
    labels, bodies, manifest = prepare()
    replies = load(FIXTURES / "mock-replies.json")
    require(set(replies) == set(CASE_IDS), "mock_case_set")
    calls, delays = [], []

    def send_mock(case_id, body):
        envelope = parse(parse(body)["contents"][0]["parts"][0]["text"])
        calls.append(case_id)
        return encode({**replies[case_id], "request_hash": envelope["request_hash"]})

    worksheets = rehearse(labels, bodies, manifest, send_mock, delays.append)
    return {
        "manifest_pin": MANIFEST_PIN,
        "independent_review_complete": manifest["independent_review_complete"],
        "mocked_requests": calls,
        "simulated_delays_seconds": delays,
        "provider_requests": 0,
        "provider_tokens": 0,
        "provider_cost_usd": 0,
        "worksheets": worksheets,
    }


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    view = cli.add_mutually_exclusive_group()
    view.add_argument("--body", choices=CASE_IDS, help="Print a pinned request body")
    view.add_argument("--mock", action="store_true", help="Print the six local mock worksheets")
    args = cli.parse_args()
    if args.mock:
        print(json.dumps(audit(), indent=2))
    else:
        _, bodies, manifest = prepare()
        if args.body:
            print(bodies[args.body]["body"].decode("utf8"))
        else:
            print(json.dumps({"manifest_pin": MANIFEST_PIN, **manifest}, indent=2))


if __name__ == "__main__":
    main()
