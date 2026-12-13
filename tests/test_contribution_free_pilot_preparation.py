"""Pure offline checks for the frozen free-tier pilot preparation."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import contribution_assisted_offline as A
import prepare_contribution_free_pilot as Pilot
from contribution_trial import parse


class AssistedFreePilotTests(unittest.TestCase):
    def test_frozen_bodies_and_source_isolation(self):
        labels, bodies, manifest = Pilot.prepare()
        self.assertEqual(tuple(bodies), Pilot.CASE_IDS)
        self.assertEqual(len(labels), 145)
        self.assertEqual(manifest["maximum_total_requests"], 6)
        self.assertEqual(manifest["maximum_paid_usd"], 0)
        for key, raw in bodies.items():
            payload = parse(raw["body"])
            self.assertEqual(set(payload), {"contents", "generationConfig"})
            spec = payload["generationConfig"]
            self.assertEqual(spec["candidateCount"], 1)
            self.assertEqual(spec["maxOutputTokens"], 1536)
            self.assertEqual(spec["responseJsonSchema"]["properties"]["request_hash"]["enum"], [raw["binding"]])
            envelope = parse(payload["contents"][0]["parts"][0]["text"])
            self.assertEqual(envelope["body"]["action"]["case_id"], key)
            self.assertEqual(set(envelope["body"]), {"version", "instructions", "taxonomy", "rules",
                                                      "rubric_hash", "action", "schema"})
            self.assertEqual(envelope["body"]["taxonomy"], labels)
            self.assertNotIn("example_score", str(envelope))

    def test_missing_time_cannot_be_draft(self):
        _, bodies, _ = Pilot.prepare()
        for key, row in bodies.items():
            values, flags = A.derive(row["case"])
            self.assertEqual(flags, ["missing:time_hours"] if key == "P03" else [])
            self.assertEqual(values["time_hours"]["value"] is None, key == "P03")


if __name__ == "__main__":
    unittest.main()
