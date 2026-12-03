"""Independently verify the constructed review walkthrough and earlier vote evidence."""
import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from contribution_source import check, hash_value
from verify_contribution_pending_evidence import verify as verify_pr85


class ContributionReviewQueue(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        output = subprocess.check_output(
            ["node", str(ROOT / "functions/experiments/contribution-review-queue/example.js")],
            cwd=ROOT, encoding="utf-8",
        )
        cls.example = json.loads(output)

    def test_coverage_and_decision_bindings(self):
        example = self.example
        source = example["source"]["source"]
        events = sorted(
            (event for event in source["events"] if event["completed_at"] or event["kind"] == "task_msg"),
            key=lambda event: event["ordinal"],
        )
        ids = [event["event_id"] for event in events]
        self.assertEqual(ids, ["event_0", "event_1", "event_2"])
        initial = example["incomplete"]
        self.assertEqual(initial["coverage"]["required"], ids)
        self.assertEqual(initial["coverage"]["assessed"], ["event_0", "event_2"])
        self.assertEqual(initial["coverage"]["pending"], ["event_1"])
        self.assertEqual(initial["coverage"]["excluded"], [{"action_id": "action_3", "reason": "task_not_completed"}])
        self.assertEqual(example["refusal"], "queue_incomplete")
        self.assertIsNone(initial["actions"][1]["revision"]["command"]["card"]["operands"]["time_hours"]["value"])
        self.assertEqual(example["draft"]["actions"][1]["status"], "draft")
        complete = example["open_reports"]
        self.assertEqual(complete["counts"]["open_reports"], 2)
        self.assertEqual(complete["coverage"]["assessed"], ids)
        self.assertEqual(complete["coverage"], example["triaged"]["coverage"])
        self.assertEqual(example["advanced"]["coverage"]["pending"], ["event_4"])
        for event, row in zip(events, complete["actions"]):
            revision, approval = row["revision"], row["approval"]
            expected_revision = hash_value({"command": revision["command"], "correction_for": None})
            self.assertEqual(approval["digest"], hash_value(approval["record"]))
            self.assertEqual(approval["record"]["revision"], expected_revision)
            self.assertEqual(approval["record"]["binding_hash"], hash_value(row["binding"]))
            self.assertEqual(row["binding"]["content_hash"], event["content_hash"])
            self.assertEqual(row["binding"]["captured_row_hash"], hash_value(row["capture"]))
        task = complete["actions"][0]
        for row, disposition in zip(example["triaged"]["reports"], ["reviewed_no_change", "requires_correction_decision"]):
            self.assertEqual(row["status"], disposition)
            decision = row["decision"]
            self.assertEqual(decision["digest"], hash_value(decision["record"]))
            self.assertEqual(decision["record"]["report_hash"], hash_value(row["report"]))
            self.assertEqual(decision["record"]["target_event_hash"], hash_value(task["event"]))
            self.assertEqual(decision["record"]["target_approval"], task["approval"]["digest"])

    def test_full_precision_and_independent_expected_totals(self):
        for name, expected_mark in [("baseline", 0), ("marked", 1 / 800), ("restored", 0)]:
            with self.subTest(name=name):
                preview = self.example[name]
                generation = preview["generation"]
                independent = check({
                    "bundle": preview["source"], "resolved": preview["resolved"],
                    "public": generation["public_input"], "calculation": generation["diagnostics"],
                })
                self.assertTrue(independent["complete"])
                self.assertEqual(independent["selected"], 3)
                self.assertLessEqual(independent["max_absolute_error"], 1e-12)
                expected = [1, 0.3 * 0.25, expected_mark, 0]
                norm = 1 + sum(abs(value) for value in expected) / 4
                for index, (row, C) in enumerate(zip(generation["board"]["members"], expected), 1):
                    signed = .7 * index / 2.5 + .1 * index / 2.5 + .2 * C / norm
                    self.assertAlmostEqual(row["C"], C, places=14)
                    self.assertAlmostEqual(row["C_norm"], C / norm, places=14)
                    self.assertAlmostEqual(row["signed_isr"], signed, places=14)
                    self.assertAlmostEqual(row["voting_weight"], max(0, signed), places=14)

    def test_retained_preexisting_vote(self):
        proof = verify_pr85()
        self.assertTrue(proof["complete"])
        self.assertEqual(proof["evidence_files"], 42)
        self.assertEqual(proof["max_absolute_error"], 0)
        self.assertTrue(proof["session_spent"])
