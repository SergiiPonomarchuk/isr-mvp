"""Offline question-contract tests. Fixtures exercise local parsing, not model behavior."""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import prepare_contribution_question_contract as C
from contribution_trial import parse
from contribution_trial_request import encode
from test_contribution_free_pilot_schema_revision import mock_response


def reply(key, case):
    response = mock_response(key, case)
    for effect in response["effects"]:
        del effect["actor"]
    return response


def audit():
    labels, bodies, manifest = C.prepare()
    rows = []
    for key, row in bodies.items():
        raw = encode(reply(key, row))
        value = C.worksheet(row["case"], labels, row["rubric_hash"], raw)
        rows.append(dict(case=key, status=value["status"], flags=value["flags"],
                         review_required=value["review_required"],
                         model_question_keys=[q["key"] for q in value["response"]["questions"]],
                         model_effects=[dict(items=e["candidates"], sign=e["direction"], question=e["question"])
                                        for e in value["response"]["effects"]]))
    return dict(manifest_pin=C.PIN, execution_approved=manifest["execution_approved"],
                mocked_responses=len(rows), provider_requests=0, provider_tokens=0, provider_cost_usd=0,
                worksheets=rows)


class QuestionContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.labels, cls.bodies, cls.manifest = C.prepare()
        _, cls.previous, _ = C.Pilot.prepare_revision()

    def setUp(self):
        failure = AssertionError("provider transport forbidden")
        for name in ("socket.create_connection", "http.client.HTTPSConnection"):
            guard = patch(name, side_effect=failure)
            guard.start()
            self.addCleanup(guard.stop)

    def evaluate(self, key, response):
        row = self.bodies[key]
        return C.worksheet(row["case"], self.labels, row["rubric_hash"], encode(response))

    def test_six_mocks_and_frozen_dispositions(self):
        observed = audit()
        self.assertEqual(observed, C.load(C.Pilot.FIX / "question-contract-offline.json"))
        self.assertFalse(observed["execution_approved"])
        self.assertEqual([r["case"] for r in observed["worksheets"] if r["status"] == "needs_evidence"], ["P03","P04"])
        expected = {r["id"]:r for r in C.load(C.Pilot.FIX / "manual.json")["cases"]}
        for row in observed["worksheets"]:
            self.assertEqual(row["status"], expected[row["case"]]["status"])
            effects = [["|".join(sorted(e["items"])),e["sign"]] for e in row["model_effects"]]
            self.assertEqual(effects, expected[row["case"]]["effects"])
            self.assertTrue(row["review_required"])
        self.assertEqual(observed["worksheets"][2]["model_question_keys"], ["time_hours"])
        self.assertIn("mapping:effect-1", observed["worksheets"][3]["flags"])

    def test_exact_provider_schema_and_actor_view_for_all_cases(self):
        for key,row in self.bodies.items():
            with self.subTest(case=key):
                wire = parse(row["body"])
                schema = wire["generationConfig"]["responseJsonSchema"]
                envelope = parse(wire["contents"][0]["parts"][0]["text"])
                self.assertEqual(schema, envelope["body"]["schema"])
                self.assertEqual(schema["properties"]["request_hash"], {"type":"string"})
                self.assertEqual(schema["properties"]["questions"]["items"]["properties"]["key"]["enum"], list(C.QUESTION_KEYS))
                branches = schema["properties"]["effects"]["items"]["anyOf"]
                self.assertEqual(len(branches), 2)
                for length, branch in enumerate(branches,1):
                    prop = branch["properties"]
                    self.assertEqual(prop["candidates"]["minItems"], length)
                    self.assertEqual(prop["candidates"]["maxItems"], length)
                    self.assertIn("question", branch["required"])
                    self.assertEqual(prop["refs"]["items"]["enum"], C.observation_ids(row["case"]))
                    self.assertNotIn("enum", prop["id"])
                    self.assertNotIn("actor", prop)
                self.assertEqual(branches[1]["properties"]["question"], {"type":"string","minLength":1})
                actor = row["case"]["actor"]
                self.assertTrue(all(e["actor"] == actor for e in envelope["body"]["action"]["evidence"]))
                self.assertNotEqual(self.previous[key]["binding"], row["binding"])
        self.assertNotIn("Volunteer-board", self.bodies["P06"]["body"].decode())
        self.assertTrue(any(e["id"] == "third-party" for e in self.bodies["P06"]["case"]["evidence"]))

    def test_each_case_blocks_bad_question_keys_and_old_binding(self):
        archived = {x["case"]:x for x in C.load(C.Pilot.FIX / "corrected-first-responses.json")["attempts"]}
        for key,row in self.bodies.items():
            valid = reply(key,row)
            for bad in ("demographic_impact", "prioritization_hierarchy", "scope_clarification", "intent_vs_error",
                        "disclosure_policy", "effect-1"):
                with self.subTest(case=key,bad=bad), self.assertRaisesRegex(ValueError, "^question_key$"):
                    self.evaluate(key, {**valid,"questions":[dict(key=bad,prompt="Need clarification?")]})
            with self.assertRaisesRegex(ValueError, "^request_binding$"):
                C.worksheet(row["case"], self.labels, row["rubric_hash"], archived[key]["candidate_text"].encode())

    def test_both_candidates_require_nonblank_clarification(self):
        for value in (None,"","  "):
            response = reply("P04", self.bodies["P04"])
            response["effects"][0]["question"] = value
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, "^(mapping_question|text)$"):
                self.evaluate("P04",response)
        response = reply("P04", self.bodies["P04"])
        del response["effects"][0]["question"]
        with self.assertRaisesRegex(ValueError, "^effect_fields$"):
            self.evaluate("P04",response)

    def test_reject_third_party_actor_or_citation_without_rewriting(self):
        cases = [
            ({"actor":"Volunteer-board"}, "effect_fields"),
            ({"refs":["third-party"]}, "actor_observation_refs"),
            ({"refs":["booking","third-party"]}, "actor_observation_refs"),
            ({"refs":["log"]}, "actor_observation_refs"),
        ]
        for change, error in cases:
            response = reply("P06", self.bodies["P06"])
            response["effects"][0].update(change)
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, "^"+error+"$"):
                self.evaluate("P06",response)
        response = reply("P06", self.bodies["P06"])
        response["effects"] = []
        response["non_engagement"] = {"reason":"External record", "refs":["third-party"]}
        with self.assertRaisesRegex(ValueError, "^actor_observation_refs$"):
            self.evaluate("P06",response)


if __name__ == "__main__":
    unittest.main()
