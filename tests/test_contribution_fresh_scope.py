"""Exercise the offline scope and mapping evidence fields on the pinned cases."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import prepare_contribution_fresh_scope as Scope


class FreshScopeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.labels, cls.bodies, cls.manifest = Scope.prepare()
        cls.mocks = Scope.Fresh.load(Scope.Fresh.FIXTURES / "mock-replies.json")

    def evaluate(self, key, mutate):
        row = self.bodies[key]
        reply = Scope.parse(Scope.mock_reply(row, self.mocks[key]))
        mutate(reply["effects"][0])
        return Scope.worksheet(self.labels, row, Scope.encode(reply))

    def test_replays_all_six_mocks_and_copies_the_comparison_period(self):
        report = Scope.audit()
        self.assertFalse(self.manifest["execution_approved"])
        self.assertEqual(report["provider_requests"], 0)
        worksheets = report["worksheets"]
        self.assertEqual([sheet["status"] for sheet in worksheets], ["draft"] * 2 + ["needs_evidence"] * 4)
        self.assertTrue(all(sheet["review_required"] for sheet in worksheets))
        self.assertEqual(worksheets[2]["effect_evidence"][0]["period"], "3 and 8 December comparable sessions")
        self.assertEqual(worksheets[2]["flags"], ["conflict:time_hours"])
        self.assertEqual(worksheets[3]["effect_evidence"][0]["question_evidence"],
                         "Workshop layout or individual accommodation record")
        self.assertEqual(worksheets[5]["flags"], ["conflict:result"])
        self.assertEqual(worksheets[1]["response"]["effects"][0]["candidates"], ["3.2.1.a"])
        self.assertEqual([effect["candidates"] for effect in worksheets[5]["response"]["effects"]],
                         [["4.1.2.a"], ["2.1.2.a"]])

    def test_requires_cited_actor_observation_and_rejects_model_period(self):
        for case, reference in (("F02", "F02-E3"), ("F03", "F03-E2"), ("F04", "F04-E3")):
            with self.subTest(case=case), self.assertRaisesRegex(ValueError, "^scope_reference$"):
                self.evaluate(case, lambda effect: effect.update(scope_ref=reference))
        with self.assertRaisesRegex(ValueError, "^effect_fields$"):
            self.evaluate("F03", lambda effect: effect.update(period="8 December session"))
        sheet = self.evaluate("F03", lambda effect: effect.update(group="every kiln user"))
        self.assertIn("scope:effect-1", sheet["flags"])

    def test_mapping_question_needs_a_separate_evidence_request(self):
        for value in (None, "", " "):
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, "^text$"):
                self.evaluate("F04", lambda effect: effect.update(question_evidence=value))
        with self.assertRaisesRegex(ValueError, "^evidence_request_requires_ambiguity$"):
            self.evaluate("F02", lambda effect: effect.update(question_evidence="Original rule card"))
        row = self.bodies["F04"]
        wire = Scope.parse(row["body"])
        variants = wire["generationConfig"]["responseJsonSchema"]["properties"]["effects"]["items"]["anyOf"]
        self.assertEqual(variants[0]["properties"]["question_evidence"], {"type":"null"})
        self.assertEqual(variants[1]["properties"]["question_evidence"], {"type":"string", "minLength":1})
        self.assertIn("scope_ref", variants[1]["required"])


if __name__ == "__main__":
    unittest.main()
