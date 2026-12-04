import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import contribution_prompt_v2 as v2
from contribution_first_batch import pin
from verify_first_batch import verify


class Revision(unittest.TestCase):
    def test_only_instructions_change(self):
        original = v2.Simulation(v2.TASKS)
        revised = v2.RevisedRequests(original.requests)
        self.assertTrue(original.keys.keys().isdisjoint(revised.keys))
        for stage in ("D", "H"):
            keys = revised.keys_for(stage)
            self.assertEqual([revised.keys[k] for k in keys], [stage + str(i) for i in range(1, 7)])
            for key in keys:
                case = revised.keys[key]
                before = v2.parse(original.requests[case])
                after = v2.parse(revised.requests[case])
                self.assertEqual(after.pop("instructions"), v2.INSTRUCTIONS)
                self.assertEqual(before.pop("instructions"), v2.PROMPT)
                self.assertEqual(v2.encode(before), v2.encode(after))
                new = v2.batch.generate(revised.requests[case])
                old = v2.batch.generate(original.requests[case])
                self.assertNotEqual(new.pop("systemInstruction"), old.pop("systemInstruction"))
                self.assertEqual(new, old)
        original.refs.clear()
        self.assertEqual(revised.requests, v2.RevisedRequests(original.requests).requests)

    def test_manifest_and_limits(self):
        old = v2.parse((v2.TASKS / "Contribution-batch-manifest.json").read_bytes())
        new = v2.build()
        self.assertEqual(new, v2.parse((v2.TASKS / "Contribution-batch-manifest-v2.json").read_bytes()))
        for key in ("approval", "model", "api", "budget"):
            self.assertEqual(new[key], old[key])
        self.assertFalse(new["execution_authorized"])
        self.assertIsNone(new["project"])
        for stage in ("D", "H"):
            self.assertNotEqual(old["jobs"][stage]["sha256"], new["jobs"][stage]["sha256"])
            for a, b in zip(old["jobs"][stage]["cases"], new["jobs"][stage]["cases"], strict=True):
                self.assertEqual(a["case"], b["case"])
                self.assertIsNone(b["counted_tokens"])
                for field in ("key", "request_sha256", "count_sha256"):
                    self.assertNotEqual(a[field], b[field])
        self.assertEqual(new["prior_counts"] + new["remaining_trial_counts"], new["budget"]["max_counts"])
        self.assertEqual(new["prior_submissions"] + new["remaining_trial_jobs"], 3)
        self.assertLessEqual(new["prior_reservation_nanodollars"] + 2*v2.batch.JOB, v2.batch.LIMIT)

    def test_original_results_replay(self):
        root = v2.TASKS / "Contribution-D-first-results"
        identity = pin("provider", "5aebc90293af10c1bb9dfc8c9c3725c677228bb1")
        self.assertEqual(verify(root / "ledger", identity), json.loads((root / "report.json").read_bytes()))

    def test_generic_prompt_and_no_second_revision(self):
        self.assertNotRegex(v2.INSTRUCTIONS, r"\b[DH][1-6]\b|\d+\.\d+\.\d+\.[a-z]")
        with self.assertRaises(ValueError):
            v2.revised(v2.encode(dict(instructions=v2.INSTRUCTIONS)))
