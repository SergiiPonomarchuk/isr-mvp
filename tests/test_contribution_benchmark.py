"""Retain independent fixture and arithmetic verification in CI."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from verify_contribution_benchmark import FIXTURES, verify


class ContributionBenchmark(unittest.TestCase):
    def test_independent_benchmark_and_retained_pilot(self):
        recorded = json.loads((FIXTURES / "verification.json").read_text(encoding="utf8"))
        actual = verify()
        for report in (recorded, actual):
            self.assertLessEqual(report.pop("max_absolute_error"), 1e-12)
            self.assertLessEqual(report["retained_pilot"].pop("max_absolute_error"), 1e-12)
        # Floating-point operations can vary slightly across platforms.
        for old, new in zip(recorded.pop("cases"), actual.pop("cases")):
            for key, expected in old.pop("projections").items():
                for name, number in expected.items():
                    self.assertAlmostEqual(number, new["projections"][key][name], places=12)
            new.pop("projections")
            self.assertEqual(old, new)
        self.assertEqual(recorded, actual)
