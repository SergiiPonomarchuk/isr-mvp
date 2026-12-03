import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import contribution_trial as trial
from contribution_trial_sim import Simulation, sheet


class Trial(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.sim = Simulation(tmp.name)

    def test_isolation(self):
        cases, refs, rubric, labels = trial.admit()
        for case, ref in zip(cases, refs):
            ref.clear()
            raw = trial.render(case, rubric, labels)
            self.assertEqual(raw, self.sim.requests[case["case_id"]])
            self.assertNotIn(case["case_id"].encode(), raw)
            self.assertEqual(len(trial.parse(raw)["taxonomy"]), 145)
        with patch.object(trial, "PIN", "changed"), self.assertRaises(ValueError):
            trial.admit()

    def test_minutes(self):
        s = self.sim
        c, r = s.cases[3], s.refs[3]
        x = trial.mock(r)
        x["operands"]["time_hours"]["value"] = "1/60"
        self.assertEqual(trial.compare(trial.encode(x), c, r, s.labels), [])
        x["operands"]["time_hours"]["value"] = "1/0"
        with self.assertRaises(ValueError):
            trial.compare(trial.encode(x), c, r, s.labels)

    def test_bad_answers(self):
        s = self.sim
        c, r = s.cases[2], s.refs[2]
        x = trial.mock(r)
        x["operands"]["time_hours"]["value"] = 0
        x["status"] = "draft"
        self.assertEqual(trial.compare(trial.encode(x), c, r, s.labels), ["false_ready", "time_hours"])
        x = trial.mock(s.refs[-1])
        x["effects"].pop()
        self.assertIn("effects", trial.compare(trial.encode(x), s.cases[-1], s.refs[-1], s.labels))
        for raw in ("{", '{"a":1,"a":2}', trial.encode(dict(x, approved=True)),
                    trial.encode(dict(x, actor_uid="other")), trial.encode(dict(x, outcome_refs=["fake"])),
                    trial.encode(x).replace(b'"hours"', b'"seconds"')):
            with self.assertRaises(ValueError):
                trial.compare(raw, s.cases[-1], s.refs[-1], s.labels)

    def test_interruption(self):
        s = self.sim
        with self.assertRaises(ValueError):
            s.reserve("H")
        with self.assertRaises(ValueError):
            s.reserve("D", 15749)
        s.reserve("D")
        with self.assertRaises(FileExistsError):
            Simulation(s.root).reserve("D")
        pairs = s.controls("D")
        pairs[-1] = pairs[0]
        report = s.finish("D", pairs)
        self.assertEqual(report["failures"], 2)
        with self.assertRaises(FileExistsError):
            s.finish("D", s.controls("D"))
        with self.assertRaises(ValueError):
            s.freeze(simulated_review=True)
        with self.assertRaises(ValueError):
            s.reserve("D2")

    def test_revision(self):
        s = self.sim
        s.reserve("D")
        pairs = s.controls("D")
        k, raw = pairs[0]
        pairs[0] = k, raw.replace('"draft"', '"needs_evidence"')
        s.finish("D", pairs)
        s.reserve("D2")
        s.finish("D2", s.controls("D2"))
        with self.assertRaises(ValueError):
            s.freeze()
        s.freeze(simulated_review=True)
        s.reserve("H")
        self.assertEqual(s.finish("H", s.controls("H"))["failures"], 0)
        with self.assertRaises(ValueError):
            s.reserve("H")

    def test_report(self):
        self.assertEqual(sheet(), (trial.TASKS / "Contribution-draft-trial-mock.md").read_text(encoding="utf8"))
