"""Offline tests for unseen Contribution request pins and mock outcomes."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import prepare_contribution_fresh_cases as Fresh
from contribution_trial import parse
from contribution_trial_request import encode


class FreshContributionCasesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.labels, cls.bodies, cls.manifest = Fresh.prepare()
        cls.replies = Fresh.load(Fresh.FIXTURES / "mock-replies.json")

    def setUp(self):
        guard = patch("socket.create_connection", side_effect=AssertionError("network forbidden"))
        guard.start()
        self.addCleanup(guard.stop)

    def evaluate(self, key, change):
        row = self.bodies[key]
        response = deepcopy(self.replies[key])
        response["request_hash"] = row["binding"]
        change(response)
        return Fresh.Contract.worksheet(row["case"], self.labels, row["rubric_hash"], encode(response),
                                        local_ids=True, local_measurements=True)

    def test_wire_contains_source_and_rubric_without_review_material(self):
        self.assertEqual(len(self.labels), 145)
        for key, row in self.bodies.items():
            with self.subTest(case=key):
                raw = row["body"]
                wire = parse(raw)
                envelope = parse(wire["contents"][0]["parts"][0]["text"])
                body = envelope["body"]
                self.assertEqual(set(body), {"version", "instructions", "taxonomy", "rules",
                                            "rubric_hash", "source_sha256", "action", "schema"})
                self.assertEqual(body["taxonomy"], self.labels)
                self.assertEqual(envelope["request_hash"], row["binding"])
                visible = {**row["case"], "evidence": [
                    record for record in row["case"]["evidence"] if record["actor"] == row["case"]["actor"]
                ]}
                self.assertEqual(body["action"], visible)
                self.assertNotIn(b"proposed_reviewer_reference_sha256", raw)
                self.assertNotIn(b"mock_replies_sha256", raw)
                self.assertNotIn(b"F02-E3", raw)
                self.assertNotIn(b"Venn", raw)
                schema = wire["generationConfig"]["responseJsonSchema"]
                self.assertEqual(schema, body["schema"])
                self.assertNotIn("questions", schema["properties"])
                for effect in schema["properties"]["effects"]["items"]["anyOf"]:
                    self.assertNotIn("id", effect["properties"])
                    self.assertEqual(effect["properties"]["refs"]["items"]["enum"],
                                     Fresh.Contract.observation_ids(row["case"]))

    def test_mocked_outcomes_measurements_scope_and_review(self):
        report = Fresh.audit()
        self.assertEqual(report["mocked_requests"], list(Fresh.CASE_IDS))
        self.assertEqual(report["simulated_delays_seconds"], [21] * 5)
        self.assertEqual(report["provider_requests"], 0)
        self.assertFalse(report["independent_review_complete"])
        sheets = report["worksheets"]
        self.assertEqual([s["status"] for s in sheets], ["draft"] * 2 + ["needs_evidence"] * 4)
        self.assertEqual([s["flags"] for s in sheets], [
            [], [], ["conflict:time_hours"], ["mapping:effect-1"],
            ["missing:experience_min", "review:non_engagement"], ["conflict:result"],
        ])
        self.assertEqual([[q["key"] for q in s["review_questions"]] for s in sheets],
                         [[], [], ["time_hours"], [], ["experience_min"], ["result"]])
        for sheet, duration, result in zip(sheets, (0.75, 0.5, None, 2/3, 1/6, 1),
                                          (1, 2/3, 1, 1, 1, None), strict=True):
            self.assertEqual(sheet["operands"]["time_hours"]["value"], duration)
            self.assertEqual(sheet["operands"]["result"]["value"], result)
            self.assertTrue(sheet["review_required"])
            self.assertEqual(sheet["effect_ids"],
                             [f"effect-{i + 1}" for i in range(len(sheet["response"]["effects"]))])
        duration_question = sheets[2]["review_questions"][0]["prompt"]
        self.assertIn("F03-E2, F03-E3", duration_question)
        self.assertIn("active duration in minutes", duration_question)
        mapping = sheets[3]["response"]["effects"][0]
        self.assertEqual(set(mapping["candidates"]), {"1.4.2.a", "1.4.2.b"})
        self.assertIn("layout or accommodation record", mapping["question"])
        self.assertIsNone(sheets[4]["operands"]["experience_min"]["value"])
        self.assertIn("minimum relevant practice in hours", sheets[4]["review_questions"][0]["prompt"])
        self.assertIn("F06-E1, F06-E2, F06-E4", sheets[5]["review_questions"][0]["prompt"])
        self.assertEqual([effect["candidates"] for effect in sheets[5]["response"]["effects"]],
                         [["4.1.2.a"], ["2.1.2.a"]])
        self.assertEqual([effect["direction"] for s in sheets for effect in s["response"]["effects"]],
                         [1, 1, 1, -1, 1, 1])

    def test_rejects_approval_guesses_stale_binding_and_third_party_effect(self):
        for field, value in (("status", "ready"), ("approval", True), ("score", 80),
                             ("operands", {"time_hours": 1}), ("questions", [])):
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, "^response_fields$"):
                self.evaluate("F03", lambda response: response.update({field: value}))
        with self.assertRaisesRegex(ValueError, "^request_binding$"):
            self.evaluate("F01", lambda response: response.update(request_hash=self.bodies["F02"]["binding"]))
        with self.assertRaisesRegex(ValueError, "^actor_observation_refs$"):
            self.evaluate("F02", lambda response: response["effects"][0].update(refs=["F02-E3"]))
        with self.assertRaisesRegex(ValueError, "^mapping_question$"):
            self.evaluate("F04", lambda response: response["effects"][0].update(question=None))
        with self.assertRaisesRegex(ValueError, "^question_requires_ambiguity$"):
            self.evaluate("F01", lambda response: response["effects"][0].update(question="How many minutes?"))

    def test_mock_rehearsal_checks_every_pin_before_first_call_and_does_not_retry(self):
        transport, delay = Mock(), Mock()
        changed = deepcopy(self.bodies)
        changed["F06"]["body"] += b" "
        with self.assertRaisesRegex(ValueError, "^fresh_body_pin$"):
            Fresh.rehearse(self.labels, changed, self.manifest, transport, delay)
        with self.assertRaisesRegex(ValueError, "^fresh_request_cap$"):
            Fresh.rehearse(self.labels, {**self.bodies, "F07": self.bodies["F06"]},
                           self.manifest, transport, delay)
        transport.assert_not_called()
        delay.assert_not_called()

        first = encode({**self.replies["F01"], "request_hash": self.bodies["F01"]["binding"]})
        transport.side_effect = [first, ValueError("simulated transport failure")]
        with self.assertRaisesRegex(ValueError, "^simulated transport failure$"):
            Fresh.rehearse(self.labels, self.bodies, self.manifest, transport, delay)
        self.assertEqual([call.args[0] for call in transport.call_args_list], ["F01", "F02"])
        delay.assert_called_once_with(21)


    def test_evidence_revision_changes_only_guidance_version_and_binding(self):
        labels, revised, manifest = Fresh.prepare(revision=True)
        self.assertEqual(labels, self.labels)
        self.assertEqual(manifest["previous_manifest_pin"], Fresh.MANIFEST_PIN)
        self.assertFalse(manifest["execution_approved"])
        for key, row in revised.items():
            with self.subTest(case=key):
                original = self.bodies[key]
                old_wire, new_wire = (parse(x["body"]) for x in (original, row))
                self.assertEqual(new_wire["generationConfig"], old_wire["generationConfig"])
                old, new = (parse(wire["contents"][0]["parts"][0]["text"])["body"]
                            for wire in (old_wire, new_wire))
                self.assertEqual({k for k in new if new[k] != old[k]}, {"version", "instructions"})
                self.assertNotEqual(row["binding"], original["binding"])
                self.assertNotIn(Fresh.hashed(self.replies).encode(), row["body"])
                previously_bound = encode({**self.replies[key], "request_hash": original["binding"]})
                with self.assertRaisesRegex(ValueError, "^request_binding$"):
                    Fresh.Contract.worksheet(row["case"], labels, row["rubric_hash"], previously_bound,
                                             local_ids=True, local_measurements=True, fresh_evidence=True)

        guidance = Fresh.Contract.FRESH_EVIDENCE_PROMPT
        for requirement in ("advances the value", "3.2.1.a", "8.2.1.a", "Separate target completion from observed effects", "keep the full period",
                            "specific record or observation"):
            self.assertIn(requirement, guidance)

    def test_revised_mocks_preserve_review_and_separate_result_from_inclusion(self):
        report = Fresh.audit(revision=True)
        original = Fresh.audit()
        self.assertEqual(report["mocked_requests"], list(Fresh.CASE_IDS))
        self.assertEqual(report["simulated_delays_seconds"], [21] * 5)
        self.assertEqual(report["provider_requests"], 0)
        self.assertNotEqual(report["manifest_pin"], original["manifest_pin"])
        for revised, baseline in zip(report["worksheets"], original["worksheets"], strict=True):
            self.assertTrue(revised["review_required"])
            self.assertEqual({k:v for k,v in revised.items() if k not in {"request_hash","response"}},
                             {k:v for k,v in baseline.items() if k not in {"request_hash","response"}})
        f02, f03, f04 = report["worksheets"][1:4]
        self.assertEqual(f02["response"]["effects"][0]["candidates"], ["3.2.1.a"])
        self.assertEqual(f03["response"]["effects"][0]["direction"], 1)
        self.assertEqual(f03["response"]["effects"][0]["period"], "3 and 8 December comparable sessions")
        self.assertIn("layout or accommodation record", f04["response"]["effects"][0]["question"])
        f06 = report["worksheets"][-1]
        self.assertIsNone(f06["operands"]["result"]["value"])
        self.assertEqual([x["candidates"] for x in f06["response"]["effects"]],
                         [["4.1.2.a"], ["2.1.2.a"]])


if __name__ == "__main__":
    unittest.main()
