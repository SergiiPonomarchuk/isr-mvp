import sqlite3
from unittest.mock import patch
import copy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import values_evidence_pilot as pilot


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.source = {"core_values": {"domains": [75, None]}, "values_description": "We protect free choice."}
        self.labels = {"1.1.1.a": "Choice", "1.1.1.b": "Exit", "2.1.1.a": "Care"}
        self.report = {"1.1.1.a": {"score": 80, "quote": "protect free choice"}, "1.1.1.b": "needs_review"}

    def test_partial_report_excludes_null_domain_and_holds_vector(self):
        self.assertEqual(pilot.evaluate(self.source, self.labels, self.report), (["1.1.1.b"], None))

    def test_invalid_scores_quotes_and_scope_are_rejected_even_on_hold(self):
        for patch in ({"score": True}, {"score": -1}, {"quote": ""}, {"quote": "unrelated words"}):
            with self.subTest(patch=patch):
                report = copy.deepcopy(self.report)
                report["1.1.1.a"].update(patch)
                with self.assertRaises(ValueError):
                    pilot.evaluate(self.source, self.labels, report)
        for report in ({}, dict(self.report, unexpected="needs_review")):
            with self.assertRaises(ValueError):
                pilot.evaluate(self.source, self.labels, report)


    def test_missing_items_are_held_and_unknown_or_duplicate_ids_fail(self):
        entry = dict(id="1.1.1.a", score=80, quote="protect free choice")
        report = pilot.expand_report(self.source, self.labels, {"supported": [entry]})
        self.assertEqual(report, self.report)
        for entries in ([entry, entry], [dict(entry, id="2.1.1.a")]):
            with self.assertRaises(ValueError):
                pilot.expand_report(self.source, self.labels, {"supported": entries})

    def test_lost_reply_replacement_and_restart(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.executescript('''
            create table attempts(uid text, stage integer, model text, sent real, state text,
                                  usage text, primary key(uid,stage));
            create table previous_attempts as select * from attempts where 0;
            create table evidence_pilot_v1(uid text primary key, report text, vector text);
        ''')
        with db:
            db.execute("insert into attempts values(?,2,?,0,'reserved',?)",
                       (pilot.RUN + "2991", pilot.MODEL, '{"totalTokenCount":4853}'))
        sources = dict.fromkeys(pilot.UIDS, self.source)
        bodies = dict.fromkeys(pilot.UIDS, b"fixture")
        with patch.object(pilot.regen, "generate", side_effect=[({}, {}), ({"supported": []}, {})]) as send:
            for retry in (True, True):
                pilot.run(db, sources, self.labels, bodies, "fixture", retry)
            self.assertEqual(send.call_count, 2)
        self.assertEqual(db.execute("select count(*) from attempts").fetchone()[0], 3)
        self.assertEqual(db.execute("select count(*) from evidence_replies").fetchone()[0], 2)
        self.assertEqual(db.execute("select uid,vector from evidence_pilot_v1").fetchall(), [("7267", None)])

    def test_unique_sentence_excerpt(self):
        quote = "A community should... respect everyone."
        text = "A community should always respect everyone."
        self.assertEqual(pilot.source_quote(text, quote), text)
        for invalid in (text + text, text.replace("always", "act. We"), "respect everyone. A community should"):
            self.assertEqual(pilot.source_quote(invalid, quote), quote)

    def test_revised_report_requires_coverage_and_explained_inferences(self):
        entry = dict(id="1.1.1.a", evidence="indirect", reason="Choice implies autonomy.",
                     score=75, quote="protect free choice")
        reply = {"supported": [entry], "needs_review": ["1.1.1.b"]}
        report, held, vector = pilot.revised_result(self.source, self.labels, reply)
        self.assertEqual(report[entry["id"]]["evidence"], "indirect")
        self.assertEqual(held, ["1.1.1.b"])
        self.assertIsNone(vector)
        for invalid in (dict(reply, needs_review=[]), dict(reply, needs_review=["1.1.1.a"]),
                        dict(reply, supported=[dict(entry, reason="")]),
                        dict(reply, supported=[dict(entry, quote="unrelated")])):
            with self.assertRaises(ValueError):
                pilot.revised_result(self.source, self.labels, invalid)

    def test_domain_cannot_mix_ids_or_create_a_partial_vector(self):
        import values_domain_pilot as domains
        items = {"1.1.1.a": "Choice"}
        entry = dict(id="1.1.1.a", evidence="direct", reason="", score=75, quote="protect free choice")
        reply = {"supported": [entry], "needs_review": []}
        report, scores = domains.validate_domain(self.source, items, reply)
        self.assertEqual(report["1.1.1.a"]["score"], 75)
        self.assertEqual(pilot.evaluate(self.source, items, scores, domain_only=True), ([], None))
        for bad in (dict(entry, id="2.1.1.a"), dict(entry, quote="fabricated"), dict(entry, score=101)):
            with self.assertRaises(ValueError):
                domains.validate_domain(self.source, items, dict(reply, supported=[bad]))

    def test_bad_domain_holds_profile_but_continues_and_reuses_replies(self):
        import values_domain_pilot as domains
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.executescript("""
            create table source_manifest(hash text);
            create table attempts(uid text, stage integer, state text, usage text);
            create table evidence_replies(attempt text primary key, payload text);
        """)
        db.execute("insert into source_manifest values(?)", (pilot.MANIFEST_HASH,))
        jobs = {"2991": {1: ({"1.1.1.a": "Choice"}, b""), 2: ({"2.1.1.a": "Care"}, b"")}}
        for domain in (1, 2):
            attempt = domains.PREFIX + "2991/" + str(domain)
            db.execute("insert into attempts values(?,2,'reserved',null)", (attempt,))
            payload = '{}' if domain == 1 else '{"supported":[],"needs_review":["2.1.1.a"]}'
            db.execute("insert into evidence_replies values(?,?)", (attempt, payload))
        with patch.object(pilot.regen, "generate") as send:
            self.source["core_values"]["domains"][1] = 75
            domains.run(db, {"2991": self.source}, self.labels, jobs, "fixture")
            send.assert_not_called()
        self.assertEqual(db.execute("select count(*) from evidence_domains_v1").fetchone()[0], 0)
        self.assertEqual(db.execute("select count(*) from attempts where state='recorded'").fetchone()[0], 1)
