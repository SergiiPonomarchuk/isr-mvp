import json
import sys
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import contribution_first_batch as f
from verify_first_batch import verify


class FirstBatch(unittest.TestCase):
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
        self.identity = f.pin("mock", "offline-v1")
        self.runner = self.open()

    def open(self):
        return f.Runner(self.root, self.factory, lambda: self.now, "fixture-private", self.identity)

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
        return verify(self.root, self.identity)

    def test_complete(self):
        self.runner.start()
        self.assertEqual(self.conn.request.call_args.args, ("POST", f.POST))
        self.assertEqual(f.digest(self.conn.request.call_args.kwargs["body"]), f.JOB_HASH)
        self.factory.assert_called_once_with(f.counts.HOST, timeout=30)
        with self.assertRaises(ValueError):
            self.runner.poll()
        report = self.finish()
        self.assertEqual(self.conn.request.call_args.args, ("GET", "/v1beta/batches/fixture"))
        self.assertEqual(self.factory.call_count, 2)
        self.assertEqual(report["clean"], 6)
        self.assertEqual(verify(f.TASKS / "Contribution-first-batch-evidence", self.identity), report)
        self.assertEqual(report["cost_nanodollars"], 5456875)
        self.assertFalse(report["technical_failure"])
        self.assertEqual(report, json.loads((f.TASKS / "Contribution-first-batch-mock.json").read_bytes()))
        with self.assertRaises(ValueError):
            self.runner.poll()

    def test_concurrent_start(self):
        with ThreadPoolExecutor(2) as pool:
            attempts = [pool.submit(self.runner.start) for _ in range(2)]
        self.assertEqual(sum(isinstance(a.exception(), FileExistsError) for a in attempts), 1)
        self.assertEqual(self.factory.call_count, 1)

    def test_lost_ack(self):
        self.response.read.side_effect = TimeoutError("fixture-private")
        with self.assertRaises(ValueError):
            self.runner.start()
        with self.assertRaises(FileExistsError):
            self.open().start()
        self.assertEqual(verify(self.root, self.identity)["state"], "failed")
        self.assertFalse(any(b"fixture-private" in p.read_bytes() for p in self.root.iterdir()))

    def test_interrupted_poll(self):
        self.runner.start()
        self.now += 1800
        self.response.read.side_effect = KeyboardInterrupt
        with self.assertRaises(KeyboardInterrupt):
            self.runner.poll()
        with self.assertRaises(ValueError):
            self.open().poll()
        self.assertEqual(verify(self.root, self.identity)["state"], "uncertain")

    def test_torn(self):
        self.runner.start()
        (self.root / "001.json").write_bytes(b"{")
        self.now += 1800
        with self.assertRaises(ValueError):
            self.open().poll()
        self.factory.assert_called_once()

    def test_deadline(self):
        self.runner.start()
        for _ in range(48):
            self.now += 1800
            self.runner.poll()
        self.now += 1800
        with self.assertRaises(ValueError):
            self.open().poll()
        self.assertEqual(self.factory.call_count, 49)

    def test_partial(self):
        self.runner.start()
        def faults(rows):
            rows.pop()
            rows.append(rows[0])
            rows.append(dict(metadata=dict(key="foreign")))
            rows[1]["response"]["modelVersion"] = "other"
            rows[2]["response"]["candidates"][0]["finishReason"] = "MAX_TOKENS"
            rows[3]["response"]["usageMetadata"]["totalTokenCount"] = 1
            rows[4]["response"]["candidates"][0]["content"]["parts"][0]["text"] = "fixture-private"
        report = self.finish(faults)
        self.assertEqual(report["foreign"], 1)
        self.assertEqual(report["clean"], 0)
        self.assertTrue(report["technical_failure"])
        self.assertIsNone(report["cost_nanodollars"])
        self.assertNotIn(b"fixture-private", (self.root / "003.json").read_bytes())

    def test_redirect_size_and_bad_operation(self):
        for i, (status, raw) in enumerate([(307, b""), (200, b"x"*(f.LIMIT+1)),
                                           (200, b'{"name":"batches/../other"}'),
                                           (200, b'{"name":"batches/id","error":{}}')]):
            self.root = self.root.with_name(str(i))
            self.response.status, self.response.read.return_value = status, raw
            with self.assertRaises(ValueError):
                self.open().start()
        self.assertEqual(self.factory.call_count, 4)

    def test_disabled_and_drift(self):
        with patch.object(f.counts.gemini_api, "load_key") as loader:
            with self.assertRaises(PermissionError):
                f.live()
            with patch.object(f, "authorized_revision", return_value="mock"), \
                    patch.object(f.counts, "reviewed_source"), patch.object(f, "RECEIPTS", "changed"):
                with self.assertRaises(ValueError):
                    f.live()
            loader.assert_not_called()

    def test_process_interruptions(self):
        for boundary in range(4):
            self.root = self.root.with_name(str(boundary))
            runner = self.open()
            real_write = f.write
            def interrupted(path, record):
                if path.stem == f"{boundary:03}":
                    raise KeyboardInterrupt
                real_write(path, record)
            with patch.object(f, "write", interrupted), self.assertRaises(KeyboardInterrupt):
                runner.start()
                self.now += 1800
                runner.poll()
            with self.assertRaises(FileExistsError):
                self.open().start()
            if boundary == 2:
                # No read was reserved or sent, so the original pending job can continue.
                self.open().poll()
            else:
                with self.assertRaises(ValueError):
                    self.open().poll()

    def test_identity_and_late_reply(self):
        self.runner.start()
        self.now += 1800
        self.response.read.return_value = f.encode(dict(self.pending, name="batches/other"))
        with self.assertRaises(ValueError):
            self.open().poll()
        self.assertEqual(verify(self.root, self.identity)["state"], "failed")
        with self.assertRaises(ValueError):
            verify(self.root, dict(self.identity, project="other"))

    def test_expired_before_read_and_on_return(self):
        self.runner.start()
        self.now += f.DAY + 1
        with self.assertRaises(ValueError):
            self.open().poll()
        self.factory.assert_called_once()
        runner = self.open()
        runner.clock = Mock(side_effect=[self.now-2, self.now])
        with self.assertRaises(ValueError):
            runner.poll()
        self.assertEqual(verify(self.root, self.identity)["state"], "failed")

    def test_per_row_errors_and_malformed_text(self):
        self.runner.start()
        def faults(rows):
            rows[0]["error"] = {"message": "fixture-private"}
            rows[1]["response"]["candidates"][0]["content"]["parts"][0]["text"] = "{"
            rows[2]["response"]["usageMetadata"]["thoughtsTokenCount"] = 1200
        report = self.finish(faults)
        self.assertEqual(report["clean"], 3)
        self.assertIn("invalid worksheet", report["rows"][1]["issues"])
        self.assertTrue(report["technical_failure"])
