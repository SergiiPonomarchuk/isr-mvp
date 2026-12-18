from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import values_paired_free as p
from values_pacific_quota import RequestDay


class Pilot(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.marker = self.root / p.MARKER
        self.marker.write_text(p.DIGEST, encoding="ascii")
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.executescript("""
            create table attempts(uid text,stage integer,model text,sent real,state text,usage text,
                                  digest text,primary key(uid,stage));
            create table previous_attempts as select * from attempts where 0;
        """)
        self.clock = 2000000000
        self.day = RequestDay(self.clock, self.clock + 86400, 500)
        jobs = [(i//2, i%2, b"fixture", None, {}) for i in range(12)]
        for mocker in (patch.object(p.time, "time", side_effect=lambda: self.clock),
                       patch.object(p.time, "sleep", side_effect=self.advance),
                       patch.object(p, "prepare", return_value=jobs)):
            mocker.start()
            self.addCleanup(mocker.stop)
        self.logs = []

    def advance(self, seconds):
        self.clock += seconds + 0.01

    def execute(self):
        return p.run_once(self.root, self.db, {}, {}, self.day, "fixture", self.logs.append)

    def test_charge_once_then_bulk(self):
        with patch.object(p.bulk.regen, "generate", return_value=({}, {"totalTokenCount": 7})) as send:
            self.execute()
            self.execute()
            self.assertEqual(send.call_count, 12)
        self.assertEqual(self.day.remaining(self.db, self.clock), 488)
        self.assertGreaterEqual(self.clock - self.day.start, 11*4.5)
        self.assertEqual(self.db.execute("select count(*),sum(blind) from paired153").fetchone(), (12, 6))
        self.assertTrue(p.bulk.regen.reserve(self.db, "bulk31-v1/1/1", 2, p.bulk.MODEL,
                                            500, 4.5, request_day=self.day))
        self.assertEqual(self.day.remaining(self.db, self.clock), 487)

    def test_defer_without_spending(self):
        with patch.object(p.bulk.regen, "generate") as send:
            self.day = RequestDay(self.clock, self.clock + 86400, 11)
            self.execute()
            self.day = RequestDay(self.clock, self.clock + 30, 500)
            self.execute()
            self.assertTrue(self.marker.exists())
            send.assert_not_called()

    def test_partial_batch_no_retry(self):
        with patch.object(p.bulk.regen, "generate", side_effect=[({}, {}), TimeoutError()]) as send:
            self.assertTrue(self.execute())
            self.execute()
            self.assertEqual(send.call_count, 2)
            self.assertEqual(self.day.remaining(self.db, self.clock), 498)
            self.marker.write_text(p.DIGEST)
            with self.assertRaises(SystemExit):
                self.execute()

    def test_quota(self):
        with patch.object(p.bulk.regen, "generate", side_effect=ValueError("provider HTTP 429")):
            self.assertTrue(self.execute())
        self.assertEqual(self.db.execute("select state from attempts").fetchone(), ("quota",))

    def test_auth_failure(self):
        with patch.object(p.bulk.regen, "generate", side_effect=ValueError("provider HTTP 403")):
            with self.assertRaises(SystemExit):
                self.execute()
        self.assertFalse(self.marker.exists())

    def test_wrong_authorization(self):
        self.marker.write_text("wrong")
        with self.assertRaises(SystemExit):
            self.execute()
        self.assertEqual(self.day.remaining(self.db, self.clock), 500)
