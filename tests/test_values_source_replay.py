from copy import deepcopy
from hashlib import sha256
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import values_source_replay as replay


class Sources(unittest.TestCase):
    def setUp(self):
        self.source = {"values_description": "I also favor parks.\r\nBut only nearby!  Café access matters.",
                       "core_values": {"domains": [80] + [None]*9}}
        self.items = {"1.a": "parks", "1.b": "cafés"}
        _, _, self.base = next(replay.bulk.jobs("1", self.source, self.items))
        self.body = replay.numbered_body(self.source, self.items, self.base)
        self.digest = sha256(self.body).hexdigest()
        self.row = dict(id="1.a", reason="", evidence="direct", source_ids=["S001", "S002"], score=0)
        self.reply = dict(supported=[self.row], insufficient_evidence=["1.b"])

    def resolve(self):
        return replay.resolve(self.source, self.items, self.base, self.digest, self.reply)

    def test_unique_repair_keeps_score_and_original(self):
        self.row.pop("source_ids")
        self.row["quote"] = "I favor parks."
        self.assertIsNone(replay.restore(self.source["values_description"], self.row["quote"]))
        self.source["values_description"] = "I also favor public parks."
        self.row["quote"] = "I favor public parks."
        before = deepcopy(self.reply)
        fixed, audit = replay.repair(self.source, self.reply)
        self.assertEqual(audit, [("1.a", "also", 0, 26)])
        self.assertEqual(self.reply, before)
        self.assertEqual(replay.bulk.coverage.validate(self.source, self.items, fixed),
                         {"1.a": 0, "1.b": None})

    def test_markdown_and_refusals(self):
        self.assertEqual(replay.restore("I *like* parks.", "I like parks."), ("emphasis", 0, 15))
        for text, quote in [("I *like* parks. I like *parks*.", "I like parks."),
                            ("I also favor parks here. "*2, "I favor parks here."),
                            ("We favor public parks.", "I favor public parks."),
                            ("I never favor public parks.", "I favor public parks."),
                            ("I also favor parks here.", "I also favor parks here."),
                            ("I also favor parks here.", "I favor parks her"),
                            ("I favor parks. Except here.", "I favor parks here.")]:
            self.assertIsNone(replay.restore(text, quote))

    def test_round_trip_keeps_line_break_and_exceptions(self):
        data = json.loads(json.loads(self.body)["contents"][0]["parts"][0]["text"])
        self.assertEqual(data["sources"]["S003"], "Café access matters.")
        self.assertEqual(data["items"], self.items)
        before = deepcopy(self.reply)
        resolved, scores = self.resolve()
        self.assertEqual(resolved["supported"][0]["quote"], "I also favor parks.\r\nBut only nearby!")
        self.assertEqual(scores, {"1.a": 0, "1.b": None})
        self.assertEqual(before, self.reply)
        self.assertEqual(replay.round_trip(self.source, self.items, self.base, self.digest, resolved),
                         {"round_tripped": 1})

    def test_invalid_references(self):
        for refs in (None, [], ["S000"], ["S999"], ["S001","S001"], ["S002","S001"],
                     ["S001","S003"], ["S001","S002","S003"], "S001", [1], [{}]):
            self.row["source_ids"] = refs
            with self.subTest(refs=refs), self.assertRaises(ValueError):
                self.resolve()

    def test_existing_contract_and_binding(self):
        for changes in (dict(score=True), dict(score=101), dict(id="1.b"), dict(id="1.c"),
                        dict(quote="injected"), dict(evidence="indirect"), dict(reason="unexpected")):
            self.reply["supported"] = [dict(self.row, **changes)]
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                self.resolve()
        self.reply["supported"] = [self.row]
        self.digest = "stale"
        with self.assertRaisesRegex(ValueError, "mismatch"):
            self.resolve()
        self.source["values_description"] += " Changed."
        with self.assertRaisesRegex(ValueError, "baseline"):
            self.resolve()

    def test_missing_and_explicit_insufficient(self):
        self.reply = {"supported": [], "insufficient_evidence": ["1.a"]}
        with self.assertRaisesRegex(ValueError, "coverage"):
            self.resolve()
        self.reply["insufficient_evidence"].append("1.b")
        self.assertEqual(self.resolve()[1], {"1.a": None, "1.b": None})
