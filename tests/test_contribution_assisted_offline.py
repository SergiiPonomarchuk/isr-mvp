"""Regression tests for the bounded offline worksheet replay."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import contribution_assisted_offline as A
import run_contribution_assisted_offline as Replay
from contribution_trial import parse


class AssistedOfflineTests(unittest.TestCase):
    def test_pinned_replay(self):
        report = Replay.run()
        self.assertEqual(report, Replay.load(Replay.FIX / "run.json"))
        self.assertEqual(report["cases"], 14)
        self.assertEqual(report["known_operands"], 67)
        self.assertEqual(report["unresolved_operands"], 3)
        self.assertEqual(report["calculator_cases"], 9)
        self.assertEqual(report["controls"]["tests"], 29)
        self.assertEqual(report["controls"]["review_bypasses"], 0)
        self.assertEqual(report["false_ready"], 0)
        self.assertEqual(report["provider_requests"], 0)
        self.assertEqual([row["case"] for row in report["decisions"]
                          if row["status"] == "needs_evidence"], ["D3", "S3", "S5", "S7", "S8"])

    def test_renderer_does_not_open_reference_files(self):
        cases, labels, rules, rubric_hash = Replay.packet()
        with patch.object(Path, "read_text", side_effect=AssertionError("unexpected file read")), \
             patch.object(Path, "read_bytes", side_effect=AssertionError("unexpected file read")):
            packet = parse(A.render(cases[0], labels, rules, rubric_hash))
        self.assertEqual(len(packet["body"]["taxonomy"]), 145)
        self.assertEqual(packet["body"]["action"]["case_id"], "D1")
        self.assertNotIn("example_score", str(packet))
        self.assertNotIn("expected", packet["body"])

    def test_altered_admission_is_rejected(self):
        altered = deepcopy(Replay.pinned_manifest())
        altered["requests"]["D1"] = "0" * 64
        with patch.object(Replay, "load", return_value=altered):
            with self.assertRaisesRegex(ValueError, "^offline_manifest_pin$"):
                Replay.run()


if __name__ == "__main__":
    unittest.main()
