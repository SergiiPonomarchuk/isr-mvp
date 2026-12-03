"""Verify correction cutoffs and the arithmetic from the constructed notice facts."""
import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from contribution_source import check, hash_value


class ContributionCorrection(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.example = json.loads(subprocess.check_output(
            ["node", str(ROOT / "functions/experiments/contribution-correction/example.js")],
            cwd=ROOT, encoding="utf-8",
        ))

    def test_correction_ledger_and_publication(self):
        example = self.example
        flow = example["workflow"]
        hold = flow["held"]["cases"][0]["hold"]
        self.assertEqual(hold["published_at"], flow["held"]["cutoff"])
        self.assertLess(flow["scheduled"]["cutoff"], hold["published_at"])
        self.assertEqual(flow["held"]["holds"][0]["decision_hash"], hash_value(hold))
        self.assertEqual(flow["refusal"]["message"], "queue_assessment_on_hold")
        self.assertEqual(flow["race"], "queue_stale_check")
        self.assertNotIn("event_0", flow["independent"]["coverage"]["required"])
        result = example["resolved_queue"]
        first, second = result["cases"]
        self.assertEqual([first["resolution"]["kind"], second["resolution"]["kind"]], ["keep", "replace"])
        task = result["actions"][0]
        self.assertEqual(task["approval"]["digest"], hash_value(second["resolution"]))
        self.assertEqual(second["resolution"]["approval"], example["baseline"]["approvals"][0])
        self.assertEqual(task["revision"]["digest"], second["resolution"]["candidate"])
        self.assertEqual(task["assessment_known_at"], second["resolution"]["published_at"])
        self.assertEqual(example["corrected"]["cutoff"], task["assessment_known_at"])
        self.assertEqual(example["baseline"]["source"]["events"], example["corrected"]["source"]["events"])

    def test_full_precision_and_vote_freeze(self):
        for key, raw in [("baseline", 1), ("released", 1), ("before_replacement", 1), ("corrected", 0.5)]:
            with self.subTest(key=key):
                preview = self.example[key]
                generation = preview["generation"]
                observed = check({"bundle": preview["source"], "resolved": preview["resolved"],
                                  "public": generation["public_input"], "calculation": generation["diagnostics"]})
                self.assertTrue(observed["complete"])
                self.assertLessEqual(observed["max_absolute_error"], 1e-12)
                expected = [raw, 0.3 * 0.25, 0, 0]
                norm = 1 + sum(abs(c) for c in expected) / 4
                for index, (row, c) in enumerate(zip(generation["board"]["members"], expected), 1):
                    self.assertAlmostEqual(row["C"], c, places=14)
                    self.assertAlmostEqual(row["C_norm"], c / norm, places=14)
                    self.assertAlmostEqual(row["signed_isr"], .8 * index / 2.5 + .2 * c / norm, places=14)
                    self.assertAlmostEqual(row["voting_weight"], row["signed_isr"], places=14)
        vote = self.example["vote"]
        baseline = self.example["baseline"]
        self.assertEqual(vote["generation_hash"], baseline["generation"]["generation_hash"])
        self.assertEqual(vote["history_hash"], baseline["history"]["digest"])
        self.assertEqual(vote["result_hash"], hash_value(vote["after"]))
        self.assertEqual(vote["original"], vote["after"])
        board = baseline["generation"]["board"]["members"]
        pool = sum(row["voting_weight"] for row in board)
        totals = [sum(row["voting_weight"] for row in board if vote["choices"][row["uid"]] == choice)
                  for choice in range(2)]
        self.assertEqual(vote["original"]["winner"], max(range(2), key=totals.__getitem__))
        self.assertAlmostEqual(vote["original"]["pool"], pool, places=14)