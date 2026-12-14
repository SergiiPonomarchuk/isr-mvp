"""High-risk archive boundaries for the offline sandbox dry run."""
import math
from pathlib import Path
import sys
import unittest
from collections import Counter

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import prepare_d2_sandbox_history as History


class SandboxHistoryTests(unittest.TestCase):
    def test_only_exact_sandbox_emulator_target_is_accepted(self):
        self.assertEqual(History.target("demo-isr-sandbox", "127.0.0.1:8089")["database"], "(default)")
        for project, host in (("demo-isr-normal", "127.0.0.1:8089"),
                              ("demo-isr-sandbox", "127.0.0.1:8080"),
                              ("demo-isr-sandbox", "firestore.googleapis.com")):
            with self.subTest(project=project, host=host), self.assertRaises(History.RecoveryError):
                History.target(project, host)

    def test_removes_legacy_credentials_and_source_scope_flags_recursively(self):
        removed, refs = Counter(), set()
        original = {"email": "fixture", "sandboxEligible": True,
                    "nested": [{"passwordHash": "fixture", "refresh_token": "fixture", "score": -0.0}],
                    "target": {"__type": "reference", "path": "users/7"}}
        clean = History.project_fields(original, removed, refs)
        self.assertEqual(clean, {"nested": [{"score": -0.0}], "target": original["target"]})
        self.assertEqual(math.copysign(1, clean["nested"][0]["score"]), -1)
        self.assertEqual(refs, {"users/7"})
        self.assertEqual(removed, {"email": 1, "source_sandbox_flag": 1, "passwordhash": 1,
                                   "refreshtoken": 1})
        self.assertIn("email", original)

    def test_absolute_references_and_outside_roster_actors_are_refused(self):
        with self.assertRaises(History.RecoveryError):
            History.project_fields({"link": "projects/normal/databases/(default)/documents/users/7"},
                                   Counter(), set())
        with self.assertRaises(History.RecoveryError):
            History.check_actors("discussions__messages", {"uid": 8}, {"7"})
        with self.assertRaises(History.RecoveryError):
            History.check_actors("issues", {"submitter_id": "7", "votes": {"8": 1}}, {"7"})
        self.assertEqual(History.check_actors("users", {"socialRelations": [{"id": "7", "relative": "8"}]},
                                              {"7", "8"}), 1)


if __name__ == "__main__":
    unittest.main()
