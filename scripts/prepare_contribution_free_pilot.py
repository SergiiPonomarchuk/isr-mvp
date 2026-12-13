"""Prepare frozen text request bodies locally. No network, credentials or dispatch."""
import argparse
from copy import deepcopy
import json
from pathlib import Path

import contribution_assisted_offline as A
import run_contribution_assisted_offline as Replay
from contribution_trial import TASKS, admit, digest, parse, require
from contribution_trial_request import encode

FIX = TASKS / "Contribution-assisted-free-pilot"
MODEL = "gemini-3.1-flash-lite"
ENDPOINT = "/v1beta/models/" + MODEL + ":generateContent"
CASE_IDS = tuple("P%02d" % i for i in range(1, 7))
CONFIG = dict(candidateCount=1, maxOutputTokens=1536, responseMimeType="application/json",
              thinkingConfig=dict(thinkingLevel="MINIMAL", includeThoughts=False))
MAX_BODY_BYTES = 24576
MANIFEST_PIN = "9e48f54697687b8621736c4e452255261873a3b7b66980a617b1c6f7fbacf285"
REVISION_PIN = "847f8801cf6b0e2c8d6621e6a6f88b8d1f3869b96e449041b7b57e7d0ac2fef2"


def requests(*, legacy_enum=False):
    # The approved loader checks canonical labels. The renderer never reads pilot judgments.
    _, _, rubric, labels = admit()
    sources = {name:Replay.file_digest(TASKS / name) for name in Replay.RULES}
    rubric_hash = Replay.hashed(dict(base=rubric, sources=sources, summary=Replay.RULE_SUMMARY, labels=labels))
    cases = Replay.load(FIX / "cases.json")["cases"]
    require(tuple(c["case_id"] for c in cases) == CASE_IDS, "pilot_case_order")
    require(len({x["event_id"] for x in cases}) == len(cases), "duplicate_event")
    result = {}
    for case in cases:
        envelope = A.render(case, labels, Replay.RULE_SUMMARY, rubric_hash)
        binding = parse(envelope)["request_hash"]
        if legacy_enum:
            # Audit-only reconstruction. deepcopy preserves the historical shared TEXT
            # references, so this mutation reproduces all original enum placements.
            schema = deepcopy(A.SCHEMA)
            schema["properties"]["request_hash"]["enum"] = [binding]
        else:
            # Produce independent field definitions even where A.SCHEMA reuses TEXT.
            schema = parse(encode(A.SCHEMA))
        # Use the provider's documented nullable type syntax, retaining the local parser.
        non_engagement = schema["properties"]["non_engagement"]["anyOf"][0]
        schema["properties"]["non_engagement"] = {**non_engagement, "type":["object","null"]}
        body = encode(dict(contents=[dict(role="user", parts=[dict(text=envelope.decode("utf8"))])],
                           generationConfig={**CONFIG, "responseJsonSchema":schema}))
        require(len(body) <= MAX_BODY_BYTES, "pilot_body_limit")
        result[case["case_id"]] = dict(body=body, case=case, binding=binding, rubric_hash=rubric_hash)
    return labels, result


def manifest_for(bodies):
    return dict(version="assisted-free-pilot-manifest-1", model=MODEL, route=ENDPOINT,
                maximum_total_requests=6, maximum_paid_usd=0, minimum_seconds_between_starts=20,
                max_body_bytes=MAX_BODY_BYTES, max_output_tokens_per_request=CONFIG["maxOutputTokens"],
                inputs_sha256=Replay.file_digest(FIX / "cases.json"),
                reviewer_reference_sha256=Replay.file_digest(FIX / "manual.json"),
                renderer_sha256=Replay.file_digest(Path(A.__file__)),
                bodies=[dict(case=key, bytes=len(x["body"]), sha256=digest(x["body"]),
                             request_hash=x["binding"], rubric_hash=x["rubric_hash"])
                        for key, x in bodies.items()])


def prepare():
    """Preserve the original pilot contract for replay and audit."""
    labels, bodies = requests(legacy_enum=True)
    saved = Replay.load(FIX / "manifest.json")
    require(Replay.hashed(saved) == MANIFEST_PIN, "pilot_manifest_pin")
    require(manifest_for(bodies) == saved, "pilot_request_pin")
    return labels, bodies, saved


def revision_manifest_for(bodies):
    return {**manifest_for(bodies), "version":"assisted-free-pilot-schema-revision-1",
            "original_manifest_pin":MANIFEST_PIN, "execution_approved":False}


def prepare_revision():
    """Preview only. The deployed one-shot runner still checks the original manifest."""
    labels, bodies = requests()
    saved = Replay.load(FIX / "schema-revision-manifest.json")
    require(Replay.hashed(saved) == REVISION_PIN, "pilot_revision_manifest_pin")
    require(revision_manifest_for(bodies) == saved, "pilot_revision_request_pin")
    return labels, bodies, saved


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--body", choices=CASE_IDS, help="Print the pinned JSON body for local inspection")
    cli.add_argument("--original", action="store_true", help="Inspect the completed pilot bodies instead")
    args = cli.parse_args()
    _, bodies, manifest = prepare() if args.original else prepare_revision()
    if args.body:
        print(bodies[args.body]["body"].decode("utf8"))
    else:
        summary = []
        for key, data in bodies.items():
            _, flags = A.derive(data["case"])
            summary.append(dict(case=key, body_bytes=len(data["body"]), deterministic_flags=flags))
        print(json.dumps(dict(schema=manifest["version"], requests_prepared=len(bodies), cases=summary,
                              maximum_total_requests=manifest["maximum_total_requests"],
                              provider_requests=0, provider_tokens=0, provider_cost_usd=0), indent=2))


if __name__ == "__main__":
    main()
