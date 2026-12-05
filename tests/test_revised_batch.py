import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import contribution_first_batch as f
import contribution_revised_batch as v


class RevisedBatch(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name) / "run"
        self.now = 100
        self.factory = Mock()
        self.conn = self.factory.return_value
        self.response = self.conn.getresponse.return_value
        self.response.status = 200
        self.pending = dict(name="batches/fixture", metadata=dict(state="BATCH_STATE_RUNNING"))
        self.response.read.return_value = f.encode(self.pending)
        self.identity = v.pin()
        self.runner = self.open()

    def open(self):
        return v.Runner(self.root, self.factory, lambda: self.now, "fixture-private", self.identity)

    def finish(self, change=lambda rows: None):
        rows = []
        for key, text in self.runner.sim.controls("D"):
            prompt = self.runner.totals[key]
            usage = dict(promptTokenCount=prompt, candidatesTokenCount=500,
                         thoughtsTokenCount=100, totalTokenCount=prompt+600)
            candidate = dict(finishReason="STOP", content=dict(parts=[dict(text=text)]))
            rows.append(dict(metadata=dict(key=key), response=dict(modelVersion=f.batch.MODEL,
                             candidates=[candidate], usageMetadata=usage)))
        change(rows)
        op = dict(name=self.pending["name"], done=True,
                  response=dict(output=dict(inlinedResponses=dict(inlinedResponses=rows[::-1]))))
        self.response.read.return_value = f.encode(op)
        self.now += 1800
        self.open().poll()
        return v.verify(self.root)

    def test_complete(self):
        self.runner.start()
        self.assertEqual(self.conn.request.call_args.args, ("POST", f.POST))
        self.assertEqual(f.digest(self.conn.request.call_args.kwargs["body"]), v.JOB)
        self.factory.assert_called_once_with(f.counts.HOST, timeout=30)
        with self.assertRaises(ValueError):
            self.runner.poll()
        report = self.finish()
        self.assertEqual(self.conn.request.call_args.args, ("GET", "/v1beta/batches/fixture"))
        self.assertEqual(self.factory.call_count, 2)
        self.assertEqual(report["clean"], 6)
        self.assertEqual(report["cost_nanodollars"], 5668375)
        self.assertEqual(report, v.verify(self.root))
        self.assertEqual(list(self.runner.totals.values()), [3959, 3958, 3951, 3949, 3964, 3966])
        with self.assertRaises(ValueError):
            self.open().poll()

    def test_reject_old_or_provider_identity(self):
        for self.identity in (f.pin("mock", "offline-v1"), dict(v.pin(), mode="provider")):
            with self.assertRaises(ValueError):
                self.open()
        self.factory.assert_not_called()

    def test_pins(self):
        for field in ("MANIFEST", "RECEIPTS", "JOB"):
            with patch.object(v, field, "stale"), self.assertRaises(ValueError):
                self.open()
        self.factory.assert_not_called()

    def test_old_ledger(self):
        with self.assertRaises(ValueError):
            v.verify(f.TASKS / "Contribution-first-batch-evidence")

    def test_uncertain_submission(self):
        self.response.read.side_effect = TimeoutError()
        with self.assertRaises(ValueError):
            self.runner.start()
        with self.assertRaises(FileExistsError):
            self.open().start()
        with self.assertRaises(ValueError):
            self.open().poll()
        self.factory.assert_called_once()
