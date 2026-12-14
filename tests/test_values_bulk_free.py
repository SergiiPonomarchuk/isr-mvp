import json
from pathlib import Path
import sqlite3
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import values_bulk_free as bulk
from values_pacific_quota import RequestDay


class BulkTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.executescript("""
            create table attempts(uid text,stage integer,model text,sent real,state text,usage text,
                                  digest text,primary key(uid,stage));
            create table previous_attempts as select * from attempts where 0;
            create table evidence_replies(attempt text primary key, payload text);
            create table bulk31_profiles(uid text primary key, state text, vector text, findings text);
        """)
        self.labels = bulk.regen.taxonomy()
        self.source = dict(values_description="We reject this.", meta=dict(uid=1,
            hash=bulk.regen.audit.sha1("We reject this."), version="1.0", vector_id="fixture",
            gl_cs=[[60,80]]*2 + [[0,0]]*8), core_values={"domains":[50,60]+[None]*8},
            conflict_resolution=[50]*36, contextual_shifts={k:[0]*10 for k in bulk.regen.audit.CONTEXTS})
        self.sources = {"1":self.source}
        self.clock = 2000000000
        clock = patch.object(bulk.time, "time", side_effect=lambda: self.clock)
        clock.start()
        self.addCleanup(clock.stop)
        sleep = patch.object(bulk.time, "sleep", side_effect=self.advance)
        sleep.start()
        self.addCleanup(sleep.stop)

    def advance(self, seconds):
        self.clock += seconds + 0.1

    def generate(self, model, key, body):
        self.assertEqual(model, "gemini-3.1-flash-lite")
        data = json.loads(json.loads(body)["contents"][0]["parts"][0]["text"])
        ids = list(data["items"])
        entry = dict(id=ids[0], evidence="direct", reason="", quote="we reject this.", score=0)
        return {"supported":[entry], "insufficient_evidence":ids[1:]}, {"totalTokenCount":100}

    def execute(self, limit=2, cap=500):
        bulk.run(self.db, self.sources, self.labels, limit, cap, "fixture")

    def test_restart_preserves_zero_null_and_raw_response(self):
        with patch.object(bulk.regen, "generate", side_effect=self.generate) as send:
            self.execute(1)
            self.execute()
            self.execute()
            self.assertEqual(send.call_count, 2)
        state, vector, fixes = self.db.execute("select state,vector,findings from bulk31_profiles").fetchone()
        self.assertEqual(state, "candidate")
        self.assertIn("case", fixes)
        items = json.loads(vector)["core_values"]["items"]
        self.assertEqual(sum(map(len, items)), 145)
        self.assertEqual(items[0][:2], [0, None])
        self.assertTrue(all(x is None for x in items[2]))
        self.assertIn("we reject this.", self.db.execute("select payload from evidence_replies").fetchone()[0])

    def test_shared_quota_and_invalid_report(self):
        self.db.execute("insert into previous_attempts(sent) values(?)", (self.clock,))
        self.db.commit()
        with patch.object(bulk.regen, "generate", return_value=({}, {})) as send:
            self.execute(cap=1)
            send.assert_not_called()
            self.advance(86401)
            self.execute()
        self.assertEqual(self.db.execute("select state,vector from bulk31_profiles").fetchone(), ("needs_review",None))

    def test_pacific_reservation_counts_previous_rows_and_stops_at_reset(self):
        start = self.clock - 600
        request_day = RequestDay(start, self.clock + 4, 2)
        self.db.executemany("insert into previous_attempts(sent) values(?)", [(start - 0.1,), (start,)])
        self.db.commit()
        with patch.object(bulk.regen, "generate", side_effect=self.generate) as send:
            bulk.run(self.db, self.sources, self.labels, 500, 500, "fixture", request_day=request_day)
            self.assertEqual(send.call_count, 1)
            self.advance(5)
            bulk.run(self.db, self.sources, self.labels, 500, 500, "fixture", request_day=request_day)
            self.assertEqual(send.call_count, 1)
            next_day = RequestDay(request_day.end, request_day.end + 86400, 500)
            bulk.run(self.db, self.sources, self.labels, 500, 500, "fixture", request_day=next_day)
            self.assertEqual(send.call_count, 2)

    def test_interruption_never_resubmits_uncertain_domain(self):
        with patch.object(bulk.regen, "generate", side_effect=TimeoutError()):
            with self.assertRaises(SystemExit):
                self.execute()
        with patch.object(bulk.regen, "generate", side_effect=self.generate) as send:
            self.execute()
            self.assertEqual(send.call_count, 1)
        self.assertEqual(self.db.execute("select vector from bulk31_profiles").fetchone(), (None,))

    def test_quota_rejection_waits_and_keeps_history(self):
        with patch.object(bulk.regen, "generate", side_effect=ValueError("provider HTTP 429")) as send:
            for _ in range(2):
                with self.assertRaises(SystemExit):
                    self.execute()
            self.assertEqual(send.call_count, 1)
        self.advance(86401)
        with patch.object(bulk.regen, "generate", side_effect=self.generate):
            self.execute()
        self.assertEqual(self.db.execute("select state from previous_attempts").fetchone(), ("quota",))

    def test_service_failure_retry_counts_against_limit(self):
        with patch.object(bulk.regen, "generate", side_effect=ValueError("provider HTTP 503")) as send:
            self.execute(1)
            self.assertEqual(send.call_count, 1)
        with patch.object(bulk.regen, "generate", side_effect=self.generate) as send:
            self.execute()
            self.assertEqual(send.call_count, 2)
        self.assertEqual(self.db.execute("select count(*) from attempts").fetchone(), (3,))
