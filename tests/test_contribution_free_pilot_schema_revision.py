"""Schema-only pilot revision checks. All candidate replies are local fixtures."""
from copy import deepcopy
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import contribution_assisted_offline as A
import prepare_contribution_free_pilot as Pilot
from contribution_trial import parse, require
from contribution_trial_request import encode
from run_contribution_assisted_offline import RULE_SUMMARY


def remove_binding_enums(node, binding):
    """Audit original bytes, leaving legitimate enums (e.g. signed direction) alone."""
    if isinstance(node, list):
        return sum(remove_binding_enums(x, binding) for x in node)
    if not isinstance(node, dict):
        return 0
    removed = int(node.get("enum") == [binding])
    if removed:
        del node["enum"]
    return removed + sum(remove_binding_enums(x, binding) for x in node.values())


# Independent mock statements for all six intended first-response dispositions.
MOCK_EFFECTS = {
    "P01": [(["3.1.1.a"], 1, "inspection", "Observed cart-walker conflicts fell during the trial.", None)],
    "P02": [(["7.1.1.a"], 1, "inspection", "The installed separate youth route improved pupil crossing safety.", None)],
    "P03": [],
    "P04": [(["1.4.2.a", "1.4.2.b"], -1, "dispatch",
             "Withdrawing accessible arrival increased difficulty for a visitor.",
             "Do route or booking records show a changed standard route or individualized assistance?")],
    "P05": [(["1.1.2.a"], 1, "sheet", "Participants gained immediate access to pre-ballot costs and hours.", None),
            (["10.1.1.a"], -1, "privacy-audit", "The public sheet exposed an identifying note reserved for staff.", None)],
    "P06": [(["1.4.2.a"], 1, "booking", "The coordinator supplied confirmed individualized transfer assistance.", None)],
}


def mock_response(key, data):
    case = data["case"]
    evidence = {e["id"]: e for e in case["evidence"]}
    effects = [dict(id=f"effect-{idx + 1}", actor=case["actor"], group=evidence[ref]["group"],
                    comparator="Before the observed change", period=evidence[ref]["period"],
                    candidates=items, direction=sign, statement=statement,
                    refs=["decision",ref] if key == "P02" else [ref], question=question)
               for idx,(items,sign,ref,statement,question) in enumerate(MOCK_EFFECTS[key])]
    return dict(request_hash=data["binding"], effects=effects,
                questions=[dict(key="time_hours", prompt="Which dated active-time record or estimate basis is available?")]
                if key == "P03" else [],
                non_engagement=dict(reason="The observation confirms receipt and records no downstream effect.",
                                    refs=["receipt"]) if key == "P03" else None)


def evaluate(labels, data, raw):
    return A.worksheet(data["case"], labels, RULE_SUMMARY, data["rubric_hash"], raw)


def replay():
    labels, original, old_manifest = Pilot.prepare()
    revised_labels, revised, revision = Pilot.prepare_revision()
    require(labels == revised_labels, "taxonomy_changed")
    archived = Pilot.Replay.load(Pilot.FIX / "first-responses.json")
    require(archived["manifest_pin"] == Pilot.MANIFEST_PIN, "archived_manifest")
    attempts = {x["case"]:x for x in archived["attempts"]}
    rows = []
    for key in Pilot.CASE_IDS:
        left, right = original[key], revised[key]
        old, new = parse(left["body"]), parse(right["body"])
        require(left["binding"] == right["binding"], "binding_changed")
        require(left["body"] != right["body"], "body_unchanged")
        schema = old["generationConfig"]["responseJsonSchema"]
        removed = remove_binding_enums(schema, left["binding"])
        require(removed == 13 and old == new, "unexpected_body_delta")
        require(new["generationConfig"]["responseJsonSchema"]["properties"]["request_hash"] ==
                {"type":"string"}, "revision_hash_schema")
        mock = mock_response(key, right)
        sheet = evaluate(labels, right, encode(mock))
        receipt = attempts[key]
        require(receipt["request_sha256"] == next(x["sha256"] for x in old_manifest["bodies"] if x["case"] == key),
                "archived_body")
        try:
            evaluate(labels, right, receipt["candidate_text"].encode())
        except ValueError as error:
            require(str(error) == receipt["worksheet_error"], "archive_disposition_changed")
            old_error = str(error)
        else:
            raise ValueError("archived_failure_accepted")
        rows.append(dict(case=key, removed_enum_sites=removed, old_bytes=len(left["body"]),
                         revised_bytes=len(right["body"]), binding_unchanged=True,
                         old_response_rejection=old_error, mock_status=sheet["status"],
                         mock_effects=[dict(items=x["candidates"], sign=x["direction"]) for x in sheet["response"]["effects"]],
                         mock_flags=sheet["flags"], review_required=sheet["review_required"]))
    return dict(version="assisted-free-pilot-schema-revision-check-1", revision_pin=Pilot.REVISION_PIN,
                execution_approved=revision["execution_approved"], provider_requests=0,
                provider_tokens=0, provider_cost_usd=0, comparisons=rows)


class FreePilotSchemaRevisionTests(unittest.TestCase):
    def setUp(self):
        network = patch("socket.create_connection", side_effect=AssertionError("network forbidden"))
        network.start()
        self.addCleanup(network.stop)

    def test_all_six_body_deltas_and_archived_outcomes(self):
        actual = replay()
        self.assertEqual(actual, Pilot.Replay.load(Pilot.FIX / "schema-revision-offline.json"))
        self.assertEqual([r["case"] for r in actual["comparisons"] if r["mock_status"] == "needs_evidence"],
                         ["P03", "P04"])
        self.assertTrue(all(r["review_required"] for r in actual["comparisons"]))
        self.assertFalse(actual["execution_approved"])

    def test_receiving_an_arbitrary_string_never_binds_the_request(self):
        labels, bodies, _ = Pilot.prepare_revision()
        for key, data in bodies.items():
            original = mock_response(key, data)
            self.assertEqual(evaluate(labels, data, encode(original))["request_hash"], data["binding"])
            next_key = Pilot.CASE_IDS[(Pilot.CASE_IDS.index(key) + 1) % len(Pilot.CASE_IDS)]
            for bad in ("", "not-a-hash", bodies[next_key]["binding"], data["binding"] + " ", 42):
                with self.subTest(case=key, altered=bad):
                    candidate = {**original, "request_hash":bad}
                    with self.assertRaisesRegex(ValueError, "^request_binding$"):
                        evaluate(labels, data, encode(candidate))
            missing = deepcopy(original)
            del missing["request_hash"]
            with self.assertRaisesRegex(ValueError, "^response_fields$"):
                evaluate(labels, data, encode(missing))
            duplicate = b'{"request_hash":"untrusted",' + encode(original)[1:]
            with self.assertRaisesRegex(ValueError, "^duplicate$"):
                evaluate(labels, data, duplicate)


if __name__ == "__main__":
    unittest.main()
