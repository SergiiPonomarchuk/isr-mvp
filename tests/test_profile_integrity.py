import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import embedding_templates as t
import mr1_check
from profile_data import job_rows, relations
from relevance_evaluator import evaluate_demographic_rules


class ProfileIntegrity(unittest.TestCase):
    def test_status(self):
        for post in ([], None, {}, [None, {}, {"job": 42}, {"job": " "}],
                     [{"job": " CHILD "}, {"job": "toddler"}, {"job": "Unemployed"}]):
            self.assertEqual(job_rows(post), [])
            self.assertEqual(evaluate_demographic_rules({"post": post}, {"employmentStatus": "employed"})[0], 0)
        p = {"post": [None, {"job": "student"}, {"job": "Nurse"}, {"job": "Teacher"}]}
        self.assertEqual(evaluate_demographic_rules(p, {"employmentStatus": "employed"})[0], 1)
        self.assertEqual(t.profile_text(p), "Occupation: Nurse; Teacher.")
        self.assertEqual(t.profile_text({"post": [{"job": "child"}]}), "Occupation: child.")

    def test_legacy(self):
        for role in ("mother", "father", "sister", "brother", "son", "daughter"):
            for suffix in ("in" + "-low", "IN" + "_LOW", "in" + "low", "in law", "in-law"):
                row = {"relative": 5, "type": role + "-" + suffix}
                fixed = relations([row])
                self.assertEqual(fixed, [{"relative": 5, "type": role + "-in-law"}])
                self.assertEqual(relations(fixed), fixed)
                self.assertEqual(mr1_check.outgoing({"socialRelations": [row]}), {"5": 0})

    def test_seed(self):
        data = json.loads((ROOT / "db/profiles.json").read_bytes())
        self.assertEqual(len(data), 9150)
        self.assertEqual(sum(bool(job_rows(p["post"])) for p in data.values()), 5016)
        for p in data.values():
            self.assertEqual(relations(p["social relations"]), p["social relations"])


class Migration(unittest.TestCase):
    def test_guarded_pack_commit_and_repeat(self):
        from types import SimpleNamespace
        from repair_profile_integrity import run, repair
        old = [{"type": "Mother_IN" + "_LOW", "relative": 2, "tie": 0}]
        pack = [{"uid": 1, "socialRelations": old, "post": [{"job": "Teacher"}]}]
        paths = ["users/1", "user_packs/pack_1"]
        plan = {path: (field, data, repair(field, data), 9)
                for path, field, data in zip(paths, ["socialRelations", "users"], [old, pack])}
        commits, queue = [], []
        records = {k: {"version": 9, field: data} for k, (field, data, _, _) in plan.items()}

        def get_all(refs, **kwargs):
            for ref in refs:
                path = ref.path
                row = records[path]
                yield SimpleNamespace(reference=SimpleNamespace(path=path), exists=True,
                                      update_time=row["version"], get=row.get)

        def commit(**kwargs):
            self.assertEqual([p for p, _, _ in queue], paths)
            for path, patch, when in queue:
                self.assertEqual(when, {"last_update_time": records[path]["version"]})
                self.assertEqual(list(patch), [plan[path][0]])
                records[path].update(patch, version=10)
            commits.append(len(queue))
            queue.clear()

        batch = SimpleNamespace(commit=commit, update=lambda p, v, option: queue.append((p.path, v, option)))
        db = SimpleNamespace(document=lambda p: SimpleNamespace(path=p), get_all=get_all, batch=lambda: batch, write_option=lambda **kw: kw)
        run(db, plan, [paths])
        self.assertEqual(commits, [])
        records[paths[0]]["version"] = 12
        with self.assertRaises(ValueError):
            run(db, plan, [paths], apply=True)
        self.assertEqual(commits, [])
        records[paths[0]]["version"] = 9
        run(db, plan, [paths], apply=True)
        run(db, plan, [paths], apply=True)
        self.assertEqual(commits, [2])
        self.assertEqual(records[paths[1]]["users"][0]["post"], pack[0]["post"])
        self.assertEqual(records[paths[0]]["socialRelations"][0]["tie"], 0)
