import sqlite3
import sys
from unittest.mock import patch
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import values_coverage30 as pilot


class CoverageTest(unittest.TestCase):
    def setUp(self):
        self.source = {"values_description": "I reject this.", "core_values": {"domains": [75]}}
        self.items = {"1.1.1.a": "First", "1.1.1.b": "Second"}
        self.entry = dict(id="1.1.1.a", score=0, evidence="direct", quote="I reject this.", reason="")

    def test_zero_is_distinct_from_explicit_insufficiency(self):
        reply = {"supported": [self.entry], "insufficient_evidence": ["1.1.1.b"]}
        self.assertEqual(pilot.validate(self.source, self.items, reply), {"1.1.1.a": 0, "1.1.1.b": None})

    def test_invalid_is_never_silently_converted_to_insufficient(self):
        for ids in ([], ["1.1.1.a"], ["1.1.1.b", "1.1.1.b"]):
            with self.assertRaises(ValueError):
                pilot.validate(self.source, self.items, {"supported": [self.entry], "insufficient_evidence": ids})
        with self.assertRaises(ValueError):
            pilot.validate(self.source, self.items, {"supported": [dict(self.entry, quote="wrong")],
                                                    "insufficient_evidence": ["1.1.1.b"]})

    def test_recovery_reuses_saved_result_without_dispatch(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.execute("create table attempts(uid text, stage integer, state text, usage text)")
        db.execute("create table evidence_replies(attempt text, payload text)")
        attempt = pilot.PREFIX + "586/5"
        for suffix, state in (("", "http503"), ("/retry", "http400"), ("/recovery", "recorded")):
            db.execute("insert into attempts values(?,2,?,null)", (attempt + suffix, state))
        db.execute("insert into evidence_replies values(?,?)", (attempt + "/recovery", "{}"))
        with patch.object(pilot.pilot.regen, "generate") as send:
            self.assertEqual(pilot.fetch_available(db, attempt, b"", "fixture"), (attempt + "/recovery", {}))
            send.assert_not_called()
