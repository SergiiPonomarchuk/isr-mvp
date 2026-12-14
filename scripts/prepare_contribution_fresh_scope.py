"""Offline preview with a cited period and a separate mapping evidence request."""
import argparse
import json

import prepare_contribution_fresh_cases as Fresh
from contribution_trial import digest, parse, require
from contribution_trial_request import encode

VERSION = "contribution-fresh-evidence-fields-1"
PIN = "67b3eb7c0a602d00b128379291b2c1c977c65b96554bff193c0d7607102914f3"
MANIFEST = Fresh.FIXTURES / "evidence-fields-manifest.json"
GUIDANCE = """
Use scope_ref to name an observation from that effect's refs. Choose the observation that supports the affected group and the full comparison period. Copy its group and leave the period to local code.
For two candidates, use question for the distinguishing fact and question_evidence for a concrete type of record or observation to consult. Leave both null for one candidate.
If a prerequisite changes who qualifies, rate the documented change in opportunity under 4.1.2.a. Use 3.2.1.a if the evidenced change is whether people can find or understand a standing rule. A changed eligibility condition alone supplies no separate evidence that standing rules became easier to know.
When separate observations support opportunity and social participation, cite each mechanism in one effect. Do not add a third effect that combines the two or invent competing explanations already resolved by the records.
"""


def build():
    labels, previous, manifest = Fresh.prepare(revision=True)
    bodies = {}
    for case_id, row in previous.items():
        wire = parse(row["body"])
        part = wire["contents"][0]["parts"][0]
        envelope = parse(part["text"])
        body = envelope["body"]
        prior_guidance, _, _ = body["instructions"].rpartition(
            "For each effect, copy the group and period from a cited observation")
        require(bool(prior_guidance), "previous_scope_instruction")
        body["version"] = VERSION
        body["instructions"] = prior_guidance + GUIDANCE
        schema = body["schema"]
        for branch in schema["properties"]["effects"]["items"]["anyOf"]:
            props = branch["properties"]
            del props["period"]
            props["scope_ref"] = props["refs"]["items"]
            props["question_evidence"] = props["question"]
            branch["required"] = list(props)
        binding = digest(encode(body))
        part["text"] = encode({"request_hash": binding, "body": body}).decode("utf8")
        wire["generationConfig"]["responseJsonSchema"] = schema
        content = encode(wire)
        require(len(content) <= manifest["maximum_request_body_bytes"], "fresh_fields_body_size")
        bodies[case_id] = {**row, "body": content, "binding": binding, "prior_binding": row["binding"]}
    return labels, bodies, {
        **manifest, "version": VERSION, "worksheet_contract": VERSION, "execution_approved": False,
        "previous_manifest_pin": Fresh.REVISION_PIN,
        "guidance_sha256": digest(GUIDANCE.encode("utf8")),
        "bodies": [{"case": key, "bytes": len(row["body"]), "sha256": digest(row["body"]),
                    "request_hash": row["binding"]} for key, row in bodies.items()],
    }


def prepare():
    labels, bodies, manifest = build()
    require(Fresh.hashed(manifest) == PIN and manifest == Fresh.load(MANIFEST), "fresh_fields_manifest")
    return labels, bodies, manifest


def worksheet(labels, row, raw):
    contract = Fresh.Contract
    checker = contract.A
    require(type(raw) is bytes and len(raw) <= checker.LIMIT, "response_limit")
    reply = parse(raw)
    checker.exact(reply, ("request_hash", "effects", "non_engagement"), "response_fields")
    require(reply["request_hash"] == row["binding"], "request_binding")
    require(type(reply["effects"]) is list and len(reply["effects"]) <= 12, "response_limits")
    expected = set(contract.effect_fields(local_ids=True)) - {"period"} | {"scope_ref", "question_evidence"}
    source = {record["id"]: record for record in row["case"]["evidence"]
              if record["actor"] == row["case"]["actor"] and record["kind"] == "observation"}
    normalized, evidence_fields = [], []
    for effect in reply["effects"]:
        checker.exact(effect, expected, "effect_fields")
        scope_ref, prompt = effect["scope_ref"], effect["question_evidence"]
        require(type(scope_ref) is str and scope_ref in source and type(effect["refs"]) is list
                and scope_ref in effect["refs"], "scope_reference")
        if type(effect["candidates"]) is list and len(effect["candidates"]) == 2:
            checker.text(prompt)
        else:
            require(prompt is None, "evidence_request_requires_ambiguity")
        normalized.append({**{key: value for key, value in effect.items()
                              if key not in {"scope_ref", "question_evidence"}},
                           "period": source[scope_ref]["period"]})
        evidence_fields.append({"scope_ref": scope_ref, "period": source[scope_ref]["period"],
                                "question_evidence": prompt})
    core = {**reply, "request_hash": row["prior_binding"], "effects": normalized}
    result = contract.worksheet(row["case"], labels, row["rubric_hash"], encode(core),
                                local_ids=True, local_measurements=True, fresh_evidence=True)
    return {**result, "request_hash": row["binding"], "response": reply, "effect_evidence": evidence_fields}


def mock_reply(row, fixture):
    effects = []
    for effect in fixture["effects"]:
        effects.append({**{key: value for key, value in effect.items() if key != "period"},
                        "scope_ref": effect["refs"][0],
                        "question_evidence": "Workshop layout or individual accommodation record"
                        if effect["question"] else None})
    return encode({**fixture, "effects": effects, "request_hash": row["binding"]})


def audit():
    labels, bodies, _ = prepare()
    mocks = Fresh.load(Fresh.FIXTURES / "mock-replies.json")
    return {"manifest_pin": PIN, "provider_requests": 0,
            "worksheets": [worksheet(labels, row, mock_reply(row, mocks[key])) for key, row in bodies.items()]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    view = parser.add_mutually_exclusive_group()
    view.add_argument("--mock", action="store_true")
    view.add_argument("--body", choices=Fresh.CASE_IDS)
    args = parser.parse_args()
    if args.mock:
        print(json.dumps(audit(), indent=2))
    else:
        _, bodies, manifest = prepare()
        print(bodies[args.body]["body"].decode("utf8") if args.body else
              json.dumps({"manifest_pin": PIN, **manifest}, indent=2))


if __name__ == "__main__":
    main()
