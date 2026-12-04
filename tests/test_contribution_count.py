import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import contribution_count as c


class CountOnly(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name) / "trial"
        self.conn = Mock(spec=c.http.client.HTTPSConnection)
        self.factory = Mock(return_value=self.conn)
        self.response = self.conn.getresponse.return_value
        self.response.status = 200
        self.response.read.return_value = b'{"totalTokens":1}'

    def simulate(self):
        return c.run_mock(self.directory, self.factory)

    def test_six_pinned_posts_and_sealed_results(self):
        self.response.read.side_effect = [c.encode(dict(totalTokens=n)) for n in (1, 2, 3, 4, 5, 12000)]
        result = self.simulate()
        self.assertEqual(result, c.verify(self.directory))
        self.assertEqual(list(result["totals"].values()), [1, 2, 3, 4, 5, 12000])
        self.assertEqual(self.factory.call_count, 6)
        self.assertEqual(self.conn.request.call_count, 6)
        self.assertEqual(self.conn.close.call_count, 6)
        for call, (binding, body) in zip(self.conn.request.call_args_list, c.prepare()):
            self.assertEqual(call.args, ("POST", "/v1beta/models/gemini-3.1-flash-lite:countTokens"))
            self.assertEqual(call.kwargs["body"], body)
            self.assertEqual(c.digest(body), binding["count_sha256"])
        self.factory.assert_called_with("generativelanguage.googleapis.com", timeout=30)
        with self.assertRaises(FileExistsError):
            self.simulate()
        self.assertEqual(self.factory.call_count, 6)
        (self.directory / "D1.receipt").write_bytes(b"{}")
        with self.assertRaises(ValueError):
            c.verify(self.directory)

    def test_pin_drift_precedes_dispatch(self):
        with patch.object(c, "PIN", "changed"), self.assertRaises(ValueError):
            self.simulate()
        with patch.object(c, "count_body", return_value={}), self.assertRaises(ValueError):
            self.simulate()
        self.factory.assert_not_called()
        self.assertFalse(self.directory.exists())

    def test_redirect_or_error_stops_without_reading_body(self):
        for status in (301, 307, 429, 503):
            self.response.status = status
            with self.subTest(status=status), self.assertRaises(ValueError):
                c.run_mock(self.directory.with_name(str(status)), self.factory)
        self.response.read.assert_not_called()
        self.assertEqual(self.factory.call_count, 4)

    def test_bad_totals(self):
        bad = [b'{', b'{"totalTokens":1,"totalTokens":2}', b'{"totalTokens":1,"error":{}}',
               b" " * (c.MAX_RESPONSE + 1), b"{}", b"null"]
        bad.extend(c.encode(dict(totalTokens=x)) for x in (0, -1, True, 1.5, 12001, "2", None))
        for index, raw in enumerate(bad):
            self.response.read.return_value = raw
            with self.subTest(index=index), self.assertRaises(ValueError):
                c.run_mock(self.directory.with_name(str(index)), self.factory)
        self.assertEqual(self.factory.call_count, len(bad))

    def test_timeout_keeps_partial_receipts_and_redacts(self):
        self.response.read.side_effect = [b'{"totalTokens":21}', TimeoutError("private diagnostic")]
        with self.assertRaisesRegex(ValueError, "^count stopped at D2$"):
            self.simulate()
        self.assertTrue((self.directory / "D1.receipt").exists())
        self.assertTrue((self.directory / "D2.failed").exists())
        self.assertFalse((self.directory / "D3.reserved").exists())
        for path in self.directory.iterdir():
            self.assertNotIn(b"private diagnostic", path.read_bytes())
            self.assertNotIn(b"offline-placeholder", path.read_bytes())
        with self.assertRaises(FileNotFoundError):
            c.verify(self.directory)
        self.assertEqual(self.factory.call_count, 2)

    def test_interruption_after_reservation(self):
        self.factory.side_effect = KeyboardInterrupt
        with self.assertRaises(KeyboardInterrupt):
            self.simulate()
        self.assertTrue((self.directory / "D1.reserved").exists())
        with self.assertRaises(FileExistsError):
            self.simulate()
        self.factory.assert_called_once()

    def test_http_serialization_without_socket(self):
        _, body = c.prepare()[0]
        connection = c.http.client.HTTPSConnection(c.HOST, timeout=30)
        with patch.object(connection, "connect", side_effect=AssertionError("network")), \
                patch.object(connection, "send") as send, \
                patch.object(connection, "getresponse", return_value=self.response):
            self.assertEqual(c.exchange(connection, body, "offline-placeholder"), 1)
        wire = b"".join(call.args[0] for call in send.call_args_list)
        headers, payload = wire.split(b"\r\n\r\n", 1)
        self.assertTrue(headers.startswith(b"POST /v1beta/models/gemini-3.1-flash-lite:countTokens HTTP/1.1"))
        self.assertIn(b"Host: generativelanguage.googleapis.com", headers)
        self.assertIn(b"Content-Type: application/json", headers)
        self.assertEqual(payload, body)

    def test_live_closed(self):
        with patch.object(c.http.client, "HTTPSConnection") as network:
            with self.assertRaises(PermissionError):
                c.live()
            network.assert_not_called()


class CredentialSelection(unittest.TestCase):
    def test_explicit_root_ignores_environment(self):
        from unittest.mock import mock_open
        with patch.object(c.gemini_api.os, "environ", {"GEMINI_API_KEY": "environment-fixture"}), \
                patch.object(c.gemini_api.os.path, "exists", return_value=True), \
                patch("builtins.open", mock_open(read_data="GEMINI_API_KEY=file-fixture")) as reader:
            self.assertEqual(c.gemini_api.load_key(), "environment-fixture")
            reader.assert_not_called()
            self.assertEqual(c.gemini_api.load_key(file_root="synthetic"), "file-fixture")
            reader.assert_called_once_with(str(Path("synthetic/functions/.secret.local")), encoding="utf-8")


class Connection(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.run = self.root / "counts"
        self.record = dict(revision="a"*40, project="synthetic-project", manifest=c.PIN,
                           model=c.MODEL, cases=list(c.CASES), operation="countTokens",
                           allowance="development-v1")
        for target, field, value in [(c, "RUN", self.run), (c, "KEY_ROOT", self.root),
                                     (c.admission, "APPROVAL", self.record)]:
            self.enterContext(patch.object(target, field, value))
        self.review = self.enterContext(patch.object(c, "reviewed_source"))
        self.loader = self.enterContext(patch.object(c.gemini_api, "load_key", return_value="fixture-only"))
        self.network = self.enterContext(patch.object(c.http.client, "HTTPSConnection"))
        self.conn = self.network.return_value
        self.response = self.conn.getresponse.return_value
        self.response.status = 200
        self.response.read.return_value = b'{"totalTokens":3400}'

    def test_wiring_and_reuse(self):
        result = c.live()
        self.assertEqual(result["provider_requests"], 6)
        self.assertEqual(result["mode"], "provider")
        self.loader.assert_called_once_with(file_root=self.root)
        self.network.assert_called_with(c.HOST, timeout=30)
        self.assertEqual(self.network.call_count, 6)
        for call in self.conn.request.call_args_list:
            self.assertEqual(call.args, ("POST", c.PATH))
            self.assertEqual(call.kwargs["headers"]["x-goog-api-key"], "fixture-only")
        self.assertEqual(c.verify_provider(), result)
        with self.assertRaises(ValueError):
            c.verify(self.run)
        with self.assertRaises(ValueError):
            c.live()
        self.loader.assert_called_once()
        self.assertEqual(self.network.call_count, 6)
        for path in self.run.iterdir():
            self.assertNotIn(b"fixture-only", path.read_bytes())

    def test_scope_and_source_before_loader(self):
        for field, value in [("manifest", "other"), ("operation", "generateContent"),
                             ("cases", ["H1"]), ("project", ""), ("revision", "main")]:
            with patch.dict(self.record, {field: value}), self.assertRaises(ValueError):
                c.live()
        self.review.side_effect = ValueError("source changed")
        with self.assertRaises(ValueError):
            c.live()
        self.loader.assert_not_called()
        self.network.assert_not_called()

    def test_missing_credential_stops(self):
        self.loader.side_effect = OSError("fixture-only")
        with self.assertRaisesRegex(ValueError, "^credential unavailable$"):
            c.live()
        self.network.assert_not_called()
        self.assertFalse(self.run.exists())

    def test_partial_job_cannot_restart(self):
        self.response.read.side_effect = [b'{"totalTokens":20}', TimeoutError()]
        with self.assertRaisesRegex(ValueError, "D2"):
            c.live()
        with self.assertRaises(ValueError):
            c.live()
        self.assertEqual(self.network.call_count, 2)
        self.assertTrue((self.run / "D2.failed").exists())

    def test_mock_directory_rejected(self):
        c.run_mock(self.run, self.network)
        with self.assertRaises(ValueError):
            c.verify_provider()
        self.loader.assert_not_called()
