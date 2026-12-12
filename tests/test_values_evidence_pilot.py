import copy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import values_evidence_pilot as pilot


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.source = {"core_values": {"domains": [75, None]}, "values_description": "We protect free choice."}
        self.labels = {"1.1.1.a": "Choice", "1.1.1.b": "Exit", "2.1.1.a": "Care"}
        self.report = {"1.1.1.a": {"score": 80, "quote": "protect free choice"}, "1.1.1.b": "needs_review"}

    def test_partial_report_excludes_null_domain_and_holds_vector(self):
        self.assertEqual(pilot.evaluate(self.source, self.labels, self.report), (["1.1.1.b"], None))

    def test_invalid_scores_quotes_and_scope_are_rejected_even_on_hold(self):
        for patch in ({"score": True}, {"score": -1}, {"quote": ""}, {"quote": "unrelated words"}):
            with self.subTest(patch=patch):
                report = copy.deepcopy(self.report)
                report["1.1.1.a"].update(patch)
                with self.assertRaises(ValueError):
                    pilot.evaluate(self.source, self.labels, report)
        for report in ({}, dict(self.report, unexpected="needs_review")):
            with self.assertRaises(ValueError):
                pilot.evaluate(self.source, self.labels, report)
