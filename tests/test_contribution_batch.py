import json
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import contribution_batch as b
from contribution_trial import TASKS
from contribution_trial_request import PROMPT, SCHEMA, encode


class BatchTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.adapter = b.OfflineBatch(self.root)

    def prepare(self, stage="D"):
        for key in self.adapter.sim.keys_for(stage):
            self.adapter.count(stage, key, dict(totalTokens=12000))

    def submit(self, stage="D"):
        self.prepare(stage)
        return self.adapter.submit(stage, dict(name="batches/mock-" + stage))

    def result(self, stage="D"):
        rows = []
        for key, text in reversed(self.adapter.sim.controls(stage)):
            candidate = dict(content=dict(parts=[dict(text=text)]), finishReason="STOP")
            usage = dict(promptTokenCount=12000, candidatesTokenCount=1400,
                         thoughtsTokenCount=100, totalTokenCount=13500)
            response = dict(modelVersion=b.MODEL, candidates=[candidate], usageMetadata=usage)
            rows.append(dict(metadata=dict(key=key), response=response))
        output = dict(inlinedResponses=dict(inlinedResponses=rows))
        return dict(name="batches/mock-" + stage, done=True, response=dict(output=output)), rows

    def test_manifest(self):
        m = b.manifest(self.adapter.sim)
        self.assertEqual(m, json.loads((TASKS / "Contribution-batch-manifest.json").read_bytes()))
        self.assertEqual(m["budget"]["with_revision_nanodollars"], 47250000)
        self.assertFalse(m["execution_authorized"])
        for stage in b.STAGES:
            body = b.batch(self.adapter.sim, stage)
            for row in body["batch"]["inputConfig"]["requests"]["requests"]:
                r = row["request"]
                self.assertEqual(set(r), {"contents", "systemInstruction", "generationConfig"})
                self.assertEqual(b.count_body(r)["generateContentRequest"], dict(model=b.RESOURCE, **r))
                config = r["generationConfig"]
                self.assertEqual(config["responseMimeType"], "application/json")
                self.assertNotIn("responseJsonSchema", config)
                self.assertNotIn("responseSchema", config)
                counted = b.count_body(r)["generateContentRequest"]
                for field in ("systemInstruction", "contents"):
                    self.assertEqual(encode(counted[field]), encode(r[field]))
                instructions = counted["systemInstruction"]["parts"][0]["text"]
                self.assertTrue(instructions.startswith(PROMPT))
                schema = encode(SCHEMA).decode()
                self.assertEqual(instructions.count(schema), 1)
                self.assertTrue(instructions.endswith(schema))
                self.assertEqual(config["maxOutputTokens"], 1500)
                content = json.loads(r["contents"][0]["parts"][0]["text"])
                self.assertEqual(set(content), {"action", "rubric", "taxonomy"})
                self.assertEqual(len(content["taxonomy"]), 145)

    def test_freeze_restart_and_reordered_results(self):
        with self.assertRaises(FileNotFoundError):
            self.prepare("H")
        self.submit()
        pending = dict(name="batches/mock-D", metadata=dict(state="BATCH_STATE_RUNNING"))
        self.assertIsNone(self.adapter.poll("D", 30, pending))
        self.adapter = b.OfflineBatch(self.root)
        with self.assertRaises(ValueError):
            self.adapter.poll("D", 59, pending)
        op, _ = self.result()
        self.assertEqual(self.adapter.poll("D", 60, op)["failures"], 0)
        with self.assertRaises(ValueError):
            self.adapter.poll("D", 90, op)
        self.adapter.sim.freeze(simulated_review=True)
        self.submit("H")
        op, _ = self.result("H")
        op["response"] = op["response"]["output"]
        self.assertEqual(self.adapter.poll("H", 30, op)["failures"], 0)
        usage = json.loads((self.root / "H.usage").read_bytes())
        self.assertEqual(sum(x["nanodollars"] for x in usage["usage"].values()), b.JOB)

    def test_ambiguous_send_stays_spent(self):
        self.prepare()
        with self.assertRaises(ValueError):
            self.adapter.submit("D", {})
        with self.assertRaises(FileExistsError):
            b.OfflineBatch(self.root).submit("D", dict(name="batches/mock-D"))

    def test_oversize_count_stops(self):
        key = self.adapter.sim.keys_for("D")[0]
        with self.assertRaises(ValueError):
            self.adapter.count("D", key, dict(totalTokens=12001))
        with self.assertRaises(FileExistsError):
            self.adapter.count("D", key, dict(totalTokens=1))
        with self.assertRaises(ValueError):
            self.adapter.submit("D", {})

    def test_faults_and_partial_results(self):
        self.submit()
        op, rows = self.result()
        rows[0]["response"]["modelVersion"] = "other"
        rows[1]["response"]["usageMetadata"]["thoughtsTokenCount"] = 101
        rows[2]["response"]["candidates"][0]["finishReason"] = "MAX_TOKENS"
        del rows[3]["response"]["usageMetadata"]
        rows[4] = rows[5]
        report = self.adapter.poll("D", 30, op)
        self.assertEqual(report["failures"], 5)
        self.assertTrue(report["technical"])
        with self.assertRaises(ValueError):
            self.adapter.sim.freeze(simulated_review=True)

    def test_extra_reply(self):
        self.submit()
        op, rows = self.result()
        rows.append(rows[0])
        with self.assertRaises(ValueError):
            self.adapter.poll("D", 30, op)
        self.assertTrue((self.root / "D.first").exists())

    def test_invalid_first_text_blocks_evaluation(self):
        self.submit()
        op, rows = self.result()
        invalid = ["{", "null", "[]", '{"status":"draft","status":"draft"}', "{}"]
        for row, text in zip(rows, invalid):
            row["response"]["candidates"][0]["content"]["parts"][0]["text"] = text
        part = rows[-1]["response"]["candidates"][0]["content"]["parts"][0]
        part["text"] = json.dumps(dict(json.loads(part["text"]), approved=True))
        report = self.adapter.poll("D", 30, op)
        self.assertEqual(report["failures"], 6)
        self.assertTrue(report["technical"])
        self.assertEqual(json.loads((self.root / "D.mock-texts").read_bytes())[0]["texts"], ["{"])
        with self.assertRaises(ValueError):
            self.adapter.sim.freeze(simulated_review=True)
        with self.assertRaises(ValueError):
            self.adapter.poll("D", 60, self.result()[0])

    def test_deadline(self):
        self.submit()
        pending = dict(name="batches/mock-D", metadata=dict(state="BATCH_STATE_PENDING"))
        for minute in range(30, 1440, 30):
            self.adapter.poll("D", minute, pending)
        with self.assertRaises(ValueError):
            self.adapter.poll("D", 1440, pending)
        with self.assertRaises(ValueError):
            self.adapter.poll("D", 1470, pending)
