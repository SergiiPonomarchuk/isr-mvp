import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import values_matched_compare as compare


class ComparisonTests(unittest.TestCase):
    def test_grouped_requests_preserve_items_narrative_and_rubric(self):
        import sqlite3
        import hashlib
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.execute("create table coverage30_plan(id integer, digest text)")
        pool = {str(i): {"core_values": {"domains": [75]*10}, "values_description": "Test source"} for i in range(30)}
        pool["2"]["core_values"]["domains"][0] = None
        labels = compare.pilot.regen.taxonomy()
        original = list(compare.coverage.requests(pool, labels))
        digest = hashlib.sha256(b"".join(a.encode()+b for a,_,b in original)).hexdigest()
        db.execute("insert into coverage30_plan values(1,?)", (digest,))
        with patch.object(compare.coverage, "select", return_value=pool), patch.object(compare, "stored", return_value=True):
            _, jobs = compare.plan(db)
            _, paired = compare.plan(db, paired=True)
            jobs.extend(job for job in paired if job[0] == "paired")
        for uid in {j[1] for j in jobs}:
            for mode in ("single", "grouped", "baseline", "paired"):
                seen = []
                for name, key, attempt, items, body in jobs:
                    if key != uid or name != mode:
                        continue
                    seen.extend(items)
                    request = json.loads(body)
                    self.assertEqual(json.loads(request["contents"][0]["parts"][0]["text"])["description"], "Test source")
                    if mode == "grouped":
                        self.assertIn(len({item.split(".")[0] for item in items}), (2, 3))
                    if mode == "paired":
                        width = len({item.split(".")[0] for item in items})
                        self.assertEqual(width, 1 if attempt.startswith(compare.coverage.PREFIX) else 2)
                expected = [item for item in labels if pool[uid]["core_values"]["domains"][int(item.split(".")[0])-1] is not None]
                self.assertEqual(seen, expected)
