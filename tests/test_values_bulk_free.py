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

    def scheduled(self, count=3):
        sources = {str(i): self.source for i in range(1, count+1)}
        day = RequestDay(2000000000, 2000086400, 500, checked_at=self.clock)
        bulk.run(self.db, sources, self.labels, 500, 500, "fixture", request_day=day)

    def test_scheduled_isolates_uncertain_retry_and_moves_on(self):
        responses = iter([ValueError("provider HTTP 503"), TimeoutError()])

        def generate(*args):
            error = next(responses, None)
            if error:
                raise error
            return self.generate(*args)

        with patch.object(bulk.regen, "generate", side_effect=generate) as send:
            self.scheduled(2)
            self.scheduled(2)
            self.assertEqual(send.call_count, 2)
            self.advance(900)
            self.scheduled(2)
            self.assertEqual(send.call_count, 4)
        rows = self.db.execute("select uid,state,vector,findings from bulk31_profiles order by uid").fetchall()
        self.assertEqual(rows[0][:3], ("1", "needs_review", None))
        self.assertIn("/retry", rows[0][3])
        self.assertEqual(rows[1][1], "candidate")
        self.assertEqual(self.db.execute("select count(*) from attempts").fetchone(), (4,))

    def test_scheduled_stranded_reservation(self):
        with patch.object(bulk.regen, "generate", side_effect=KeyboardInterrupt):
            with self.assertRaises(KeyboardInterrupt):
                self.scheduled()
        with patch.object(bulk.regen, "generate", side_effect=self.generate) as send:
            self.scheduled(2)
            self.assertEqual(send.call_count, 2)
        self.assertEqual(self.db.execute("select state from attempts order by sent limit 1").fetchone(),
                         ("uncertain",))

    def test_scheduled_streak_stops_across_invocations(self):
        with patch.object(bulk.regen, "generate", side_effect=ConnectionResetError()) as send:
            self.scheduled()
            self.scheduled()
            self.assertEqual(send.call_count, 2)
        self.advance(86400)
        with patch.object(bulk.regen, "generate", side_effect=self.generate) as send:
            bulk.run(self.db, {"3": self.source}, self.labels, 500, 500, "fixture",
                     request_day=RequestDay(self.clock, self.clock + 86400, 500))
            self.assertEqual(send.call_count, 2)

    def test_timeout_charges_once_holds_profile_and_requires_post_cooldown_check(self):
        sources = {"1": self.source, "2": self.source}
        start = self.clock
        stale = RequestDay(start, start + 100, 500, checked_at=start)

        def tick(day):
            return bulk.run(self.db, sources, self.labels, 500, 500, "fixture", request_day=day)

        def timeout(*args):
            self.advance(120)
            raise TimeoutError()

        with patch.object(bulk.regen, "generate", side_effect=timeout) as send:
            self.assertIn("Cooling down", tick(stale))
            send.assert_called_once()
        self.assertEqual(self.db.execute("select state,vector from bulk31_profiles").fetchall(),
                         [("needs_review", None)])
        self.assertEqual(self.db.execute("select uid,state from attempts").fetchall(),
                         [("bulk31-v1/1/1", "timeout")])
        self.assertEqual(stale.remaining(self.db, start + 1), 499)
        # Midnight passed during the timed-out request. The hold spans the new day.
        def new_day(cap):
            return RequestDay(stale.end, stale.end + 86400, cap, checked_at=self.clock)
        with patch.object(bulk.regen, "generate", side_effect=self.generate) as send:
            self.advance(899)
            early = new_day(500)
            self.assertIn("Cooling down", tick(early))
            self.advance(1)
            self.assertIn("Refresh Free quota", tick(early))
            self.assertIn("Refresh Free quota", tick(stale))
            tick(new_day(0))
            send.assert_not_called()
            tick(new_day(500))
            self.assertEqual(send.call_count, 2)
        self.assertEqual(self.db.execute("select uid,state from bulk31_profiles order by uid").fetchall(),
                         [("1", "needs_review"), ("2", "candidate")])
        self.assertEqual(self.db.execute("select count(*) from attempts").fetchone()[0], 3)

    def test_five_classified_timeouts_do_not_stop_the_day(self):
        windows_timeout = OSError()
        windows_timeout.winerror = 10060
        errors = [TimeoutError(), ValueError("provider HTTP 408"), ValueError("provider HTTP 504"),
                  windows_timeout, TimeoutError()]
        with patch.object(bulk.regen, "generate", side_effect=errors) as send:
            for _ in errors:
                self.scheduled(6)
                self.advance(901)
            self.assertEqual(send.call_count, 5)
        with patch.object(bulk.regen, "generate", side_effect=self.generate) as send:
            self.scheduled(6)
            self.assertEqual(send.call_count, 2)
        self.assertEqual(self.db.execute("select count(*) from attempts where state='timeout'").fetchone()[0], 5)
        self.assertEqual(self.db.execute("select count(*) from bulk31_profiles where state='needs_review'").fetchone()[0], 5)

    def test_five_interspersed_failures_stop_for_day(self):
        def generate(*args):
            if send.call_count % 2 == 0:
                raise ConnectionResetError()
            return self.generate(*args)
        with patch.object(bulk.regen, "generate", side_effect=generate) as send:
            self.scheduled(8)
            self.scheduled(8)
            self.assertEqual(send.call_count, 10)

    def test_scheduled_auth_error_still_stops_immediately(self):
        with patch.object(bulk.regen, "generate", side_effect=ValueError("provider HTTP 403")) as send:
            with self.assertRaisesRegex(SystemExit, "uncertain"):
                self.scheduled()
            self.assertEqual(send.call_count, 1)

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

    def test_resume_after_sleep_does_not_retry_or_hide_auth_errors(self):
        def interrupt(*args):
            self.advance(1300)
            raise OSError("private cause")
        logs = []
        day = RequestDay(self.clock, self.clock + 86400, 500)
        with patch.object(bulk.regen, "generate", side_effect=interrupt) as send:
            stop = bulk.run(self.db, self.sources, self.labels, 500, 500, "fixture",
                            request_day=day, report=logs.append)
            self.assertIn("sleep", stop)
            self.assertEqual(logs, ["Request failure OSError"])
            self.assertEqual(send.call_count, 1)
        with patch.object(bulk.regen, "generate", side_effect=self.generate) as send:
            self.scheduled(2)
            self.assertEqual(send.call_count, 2)
        self.assertEqual(self.db.execute("select state from bulk31_profiles where uid='1'").fetchone(),
                         ("needs_review",))

    def test_recovery_after_transient_streak(self):
        for error in (ConnectionResetError(), ValueError("provider HTTP 503")):
            with self.subTest(error=type(error).__name__):
                for table in ("attempts", "bulk31_profiles", "evidence_replies"):
                    self.db.execute("delete from " + table)
                self.db.commit()
                with patch.object(bulk.regen, "generate", side_effect=error) as send:
                    self.scheduled()
                    self.scheduled()
                    self.assertEqual(send.call_count, 2)
                self.advance(901)
                with patch.object(bulk.regen, "generate", side_effect=self.generate) as resumed:
                    self.scheduled()
                    self.assertGreater(resumed.call_count, 0)

    def test_system_awake_released_on_shutdown(self):
        from values_windows_job import awake
        calls = []
        def api(value):
            calls.append(value)
            return 1
        with self.assertRaises(SystemExit), awake(api):
            raise SystemExit()
        self.assertEqual(calls, [0x80000001, 0x80000000])
        with self.assertRaises(RuntimeError), awake(lambda _: 0):
            self.fail("must stop if system hold failed")

    def test_reconciliation_charges_unmatched_and_new_attempts(self):
        from values_free_project import match_saved
        start = self.clock
        with patch.object(bulk.regen, "generate", side_effect=self.generate):
            self.scheduled(2)
        end = self.clock
        self.advance(600)
        points = [(start, end, 3)]
        self.assertEqual(match_saved(self.db, start, self.clock, points), 3)
        self.assertEqual(match_saved(self.db, start, end, points), 0)
        self.assertEqual(match_saved(self.db, start, self.clock, [(end+200,end+230,4)]), 0)
        self.db.execute("delete from evidence_replies")
        self.assertEqual(match_saved(self.db, start, self.clock, points), 0)
        self.db.execute("insert into previous_attempts(sent) values(?)", (start,))
        self.db.commit()
        day = RequestDay(start, start+86400, 3, 3)
        self.assertEqual(day.remaining(self.db, self.clock), 1)
        with patch.object(bulk.regen, "generate", side_effect=self.generate) as send:
            bulk.run(self.db, {"3":self.source}, self.labels, 500, 500, "fixture", request_day=day)
            self.assertEqual(send.call_count, 1)
        self.assertEqual(day.remaining(self.db, self.clock), 0)
