"""Local measurement-question pilot contract, tested without provider transport."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import prepare_contribution_question_contract as C
from contribution_trial import parse, require
from contribution_trial_request import encode
from test_contribution_local_effect_ids import without_ids
from test_contribution_question_contract import reply


def model_only(response, binding):
    return {**{key:value for key,value in response.items() if key != "questions"}, "request_hash":binding}


def evaluate(labels, row, response):
    return C.worksheet(row["case"], labels, row["rubric_hash"], encode(response),
                       local_ids=True, local_measurements=True)


def audit():
    labels, bodies, manifest = C.prepare_measurements()
    archived = {e["case"]:e for e in C.load(C.Pilot.FIX / "local-effect-ids-first-responses.json")["attempts"]}
    outcomes = []
    for key,row in bodies.items():
        mock = model_only(without_ids(reply(key,row)), row["binding"])
        result = evaluate(labels,row,mock)
        require(result["response"] == mock and result["review_required"], "model_payload_changed")
        # Counterfactual only: remove the retired response field and use the offline
        # request binding. Preserve every effect and never replace the archived reply.
        replay = model_only(parse(archived[key]["candidate_text"]), row["binding"])
        observed = evaluate(labels,row,replay)
        outcomes.append(dict(case=key, mock_status=result["status"], local_questions=result["review_questions"],
                             inline_questions=[x["question"] for x in result["response"]["effects"] if x["question"]],
                             counterfactual_status=observed["status"],
                             counterfactual_local_questions=observed["review_questions"],
                             counterfactual_inline_questions=[x["question"] for x in observed["response"]["effects"]
                                                             if x["question"]],
                             review_required=result["review_required"]))
    return dict(manifest_pin=C.MEASUREMENT_PIN, execution_approved=manifest["execution_approved"],
                provider_requests=0, provider_tokens=0, provider_cost_usd=0, cases=outcomes)


class LocalMeasurementQuestionsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.labels, cls.bodies, _ = C.prepare_measurements()
        _, cls.old, _ = C.prepare_local_ids()

    def setUp(self):
        guard = patch("socket.create_connection", side_effect=AssertionError("network forbidden"))
        guard.start()
        self.addCleanup(guard.stop)

    def test_all_six_have_local_questions_only_when_measurements_need_them(self):
        report = audit()
        self.assertEqual(report, C.load(C.Pilot.FIX / "local-measurement-questions-offline.json"))
        self.assertEqual([x["mock_status"] for x in report["cases"]],
                         ["draft","draft","needs_evidence","needs_evidence","draft","draft"])
        time = report["cases"][2]
        self.assertEqual([q["key"] for q in time["local_questions"]], ["time_hours"])
        self.assertIn("active duration in minutes", time["local_questions"][0]["prompt"])
        self.assertIn("dated work record or documented estimate", time["local_questions"][0]["prompt"])
        self.assertEqual(time["local_questions"], time["counterfactual_local_questions"])
        self.assertEqual([x["case"] for x in report["cases"] if x["local_questions"]], ["P03"])
        mapping = report["cases"][3]
        self.assertEqual(len(mapping["inline_questions"]), 1)
        self.assertEqual(mapping["local_questions"], [])
        self.assertFalse(report["execution_approved"])
        self.assertTrue(all(x["review_required"] for x in report["cases"]))

    def test_each_body_excludes_top_level_questions_and_rejects_stale_bindings(self):
        for key,row in self.bodies.items():
            with self.subTest(case=key):
                wire = parse(row["body"])
                schema = wire["generationConfig"]["responseJsonSchema"]
                self.assertNotIn("questions", schema["required"])
                self.assertNotIn("questions", schema["properties"])
                variants = schema["properties"]["effects"]["items"]["anyOf"]
                self.assertEqual(variants[0]["properties"]["question"], {"type":"null"})
                self.assertEqual(variants[1]["properties"]["question"], {"type":"string","minLength":1})
                prompt = parse(wire["contents"][0]["parts"][0]["text"])["body"]["instructions"]
                self.assertIn("Do not emit a top-level questions array", prompt)
                self.assertNotIn(C.MODEL_QUESTION_RULE, prompt)
                good = model_only(without_ids(reply(key,row)), row["binding"])
                with self.assertRaisesRegex(ValueError, "^response_fields$"):
                    evaluate(self.labels,row,{**good,"questions":[{"key":"time_hours","prompt":"Guess?"}]})
                with self.assertRaisesRegex(ValueError, "^request_binding$"):
                    evaluate(self.labels,row,{**good,"request_hash":self.old[key]["binding"]})

    def test_only_ambiguous_effects_keep_inline_model_questions(self):
        row = self.bodies["P01"]
        mock = model_only(without_ids(reply("P01",row)), row["binding"])
        mock["effects"][0]["question"] = "What was the active time?"
        with self.assertRaisesRegex(ValueError, "^question_requires_ambiguity$"):
            evaluate(self.labels,row,mock)
        row = self.bodies["P04"]
        mock = model_only(without_ids(reply("P04",row)), row["binding"])
        for blank in (None," "):
            with self.subTest(blank=blank), self.assertRaisesRegex(ValueError, "^(mapping_question|text)$"):
                mock["effects"][0]["question"] = blank
                evaluate(self.labels,row,mock)

    def revised_source(self, key, case):
        row = C.request(case, self.labels, self.bodies[key]["rubric_hash"], local_ids=True, local_measurements=True)
        return evaluate(self.labels,row,model_only(without_ids(reply(key,row)),row["binding"]))

    def test_questions_cover_all_five_inputs_from_source_and_distinguish_conflicts(self):
        case = deepcopy(self.bodies["P01"]["case"])
        for record in case["evidence"]:
            record.pop("measurements", None)
            record.pop("outcome", None)
        empty = self.revised_source("P01",case)
        self.assertEqual(empty["status"], "needs_evidence")
        self.assertEqual([q["key"] for q in empty["review_questions"]], list(C.A.OPERANDS))
        self.assertTrue(all(x["value"] is None for x in empty["operands"].values()))
        case = deepcopy(self.bodies["P01"]["case"])
        second = {**case["evidence"][-1], "id":"second-log",
                  "measurements":{"time_hours":{"value":80,"unit":"minutes"}}}
        case["evidence"].append(second)
        conflict = self.revised_source("P01",case)
        self.assertIn("conflict:time_hours", conflict["flags"])
        self.assertIsNone(conflict["operands"]["time_hours"]["value"])
        self.assertIn("log, second-log", conflict["review_questions"][0]["prompt"])

    def test_confirmed_active_time_clears_p03_measurement_question(self):
        case = deepcopy(self.bodies["P03"]["case"])
        case["evidence"][-1]["measurements"]["time_hours"] = {"value":15,"unit":"minutes"}
        sheet = self.revised_source("P03",case)
        self.assertEqual(sheet["operands"]["time_hours"]["value"], 0.25)
        self.assertEqual(sheet["review_questions"], [])
        self.assertEqual(sheet["flags"], ["review:non_engagement"])
        self.assertEqual(sheet["status"], "draft")
        self.assertTrue(sheet["review_required"])


if __name__ == "__main__":
    unittest.main()
