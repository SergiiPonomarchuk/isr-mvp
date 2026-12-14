"""Verify the create-only sandbox rehearsal refuses unsafe or occupied targets."""
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import rehearse_d2_sandbox_history as rehearsal


class SandboxRehearsalTests(unittest.TestCase):
    def test_normal_project_and_legacy_host_are_refused_before_connection(self):
        destination = {"GCLOUD_PROJECT": "demo-isr-sandbox", "FIRESTORE_EMULATOR_HOST": "127.0.0.1:8089"}
        for invalid in ({"GCLOUD_PROJECT": "demo-isr-normal"},
                        {"FIRESTORE_EMULATOR_HOST": "127.0.0.1:8080"}):
            with patch.dict(rehearsal.os.environ, {**destination, **invalid}),                     patch.object(rehearsal.recovery.http.client, "HTTPConnection") as connection:
                with self.assertRaisesRegex(rehearsal.recovery.RecoveryError, "exact sandbox"):
                    rehearsal.SandboxEmulator()
                connection.assert_not_called()

    def test_occupied_sandbox_is_refused_before_projection_or_writes(self):
        destination = rehearsal.preflight.target("demo-isr-sandbox", "127.0.0.1:8089")
        with patch.object(rehearsal, "SandboxEmulator") as emulator_class,                 patch.object(rehearsal.preflight, "prepare") as prepare:
            emulator = emulator_class.return_value
            emulator.post.return_value = {"collectionIds": ["users"]}
            with self.assertRaisesRegex(rehearsal.recovery.RecoveryError, "empty target"):
                rehearsal.rehearse(Path("unused"), destination)
            prepare.assert_not_called()
            emulator.restore_batch.assert_not_called()
            emulator.close.assert_called_once()

    def test_reference_values_are_rooted_in_the_sandbox_project(self):
        source = {"nested": [{"__type": "reference", "path": "users/7"}]}
        field = rehearsal.recovery.to_fields(source, root=rehearsal.ROOT)["nested"]
        self.assertEqual(field["arrayValue"]["values"][0]["referenceValue"],
                         "projects/demo-isr-sandbox/databases/(default)/documents/users/7")


if __name__ == "__main__":
    unittest.main()
