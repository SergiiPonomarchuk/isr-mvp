from datetime import datetime, timezone
import json
from pathlib import Path
import sys
import sqlite3
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from values_free_project import DAILY, MINUTE, TOKENS, MODEL, PROJECT, PROJECT_NUMBER, project_window
from values_pacific_quota import RequestDay, day_bounds


class PacificQuotaTests(unittest.TestCase):
    def test_pacific_midnight_and_daylight_changes(self):
        for day, start_hour, length in (("2026-12-14", 8, 24), ("2026-03-08", 8, 23),
                                        ("2026-11-01", 7, 25), ("2026-07-22", 7, 24)):
            with self.subTest(day=day):
                noon = datetime.fromisoformat(day + "T12:00:00+00:00").timestamp()
                start, end = day_bounds(noon)
                self.assertEqual(datetime.fromtimestamp(start, timezone.utc).hour, start_hour)
                self.assertEqual(end - start, length * 3600)
                self.assertEqual(day_bounds(end)[0], end)

    def test_shared_usage_requires_current_free_and_complete_monitoring(self):
        checked_at = datetime.fromisoformat("2026-12-14T08:15:00+00:00").timestamp()
        billing = {"billingEnabled": False, "projectId": PROJECT}
        limits = {DAILY: 500, MINUTE: 15, TOKENS: 250000}
        data = {"timeSeries": [{"points": [
            {"interval": {"endTime": "2026-12-14T07:59:00Z"}, "value": {"int64Value": "499"}},
            {"interval": {"endTime": "2026-12-14T08:01:00Z"}, "value": {"int64Value": "12"}},
        ]}]}
        def command(*args):
            if args[0] == "billing":
                return json.dumps(billing)
            if args[0] == "projects":
                return PROJECT_NUMBER
            if args[0] == "auth":
                return "mock-oauth"
            return json.dumps([{"quotaId": key, "dimensionsInfos": [{"dimensions": {"model": MODEL},
                              "applicableLocations": ["global"], "details": {"value": str(value)}}]}
                              for key, value in limits.items()])

        usage = lambda token, start, stop: data
        window = project_window(command, lambda: checked_at, 10000, usage)
        self.assertEqual(window.cap, 488)
        self.assertEqual(window.checked_at, checked_at)
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.executescript("""
            create table attempts(uid text, model text, stage integer, state text, sent real);
            create table previous_attempts as select * from attempts where 0;
            create table evidence_replies(attempt text primary key);
        """)
        for i in range(291):
            uid = f"bulk31-v1/{i}/1"
            db.execute("insert into attempts values(?,?,?,?,?)",
                       (uid, MODEL, 2, "recorded" if i < 289 else "uncertain", window.start + 70))
            if i < 289:
                db.execute("insert into evidence_replies values(?)", (uid,))
        success = {"resource":{"labels":{"method":"service.GenerateContent"}},
                   "metric":{"labels":{"response_code":"200"}}, "points":[
                       {"interval":{"startTime":"2026-12-14T07:59:33Z","endTime":"2026-12-14T08:00:33Z"},
                        "value":{"int64Value":"10"}},
                       {"interval":{"startTime":"2026-12-14T08:01:00Z","endTime":"2026-12-14T08:02:00Z"},
                        "value":{"int64Value":"290"}}]}
        def balance():
            return project_window(command, lambda: checked_at, 10000,
                                  lambda *_: {"timeSeries":[success]}, ledger=db).remaining(db, checked_at)
        self.assertEqual(balance(), 198)
        success["metric"]["labels"]["response_code"] = "403"
        self.assertEqual(balance(), 0)
        success["metric"]["labels"]["response_code"] = "200"
        success["points"][1]["value"]["int64Value"] = "500"
        self.assertEqual(balance(), 0)
        with self.assertRaisesRegex(ValueError, "incomplete"):
            project_window(command, lambda: checked_at, 10000, lambda *_: {"nextPageToken":"more"})
        recent = data["timeSeries"][0]["points"][1]["interval"]
        recent["endTime"] = "2026-12-14T08:14:00Z"
        with self.assertRaisesRegex(ValueError, "recent shared-project"):
            project_window(command, lambda: checked_at, 10000, usage)
        recent["endTime"] = "2026-12-14T08:01:00Z"
        limits[MINUTE] = 13
        with self.assertRaisesRegex(ValueError, "rate limits"):
            project_window(command, lambda: checked_at, 10000, usage)
        billing["billingEnabled"] = True
        with self.assertRaisesRegex(ValueError, "Free project"):
            project_window(command, lambda: checked_at, 10000, usage)

    def test_rejects_invalid_remote_count(self):
        for count in (-1, float("nan"), True):
            with self.subTest(count=count), self.assertRaises(ValueError):
                RequestDay.from_project(1800000000, 500, count)


if __name__ == "__main__":
    unittest.main()
