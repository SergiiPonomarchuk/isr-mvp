from datetime import datetime, timezone
import json
from pathlib import Path
import sys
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
