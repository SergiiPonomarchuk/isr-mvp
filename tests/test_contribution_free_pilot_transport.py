"""Mocked one-shot transport controls, with no network."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import sqlite3
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import run_contribution_free_pilot as R
from contribution_trial_request import encode


def proof():
    return dict(project="test-project", project_number="123", tier="Free", billing_enabled=False,
                remaining_rpd=6, available_rpm=15, available_tpm=250000,
                checked_at=R.now(), source="cloud_current_usage", manifest_pin=R.Pilot.MANIFEST_PIN)


class FreePilotTransportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.labels, cls.bodies, cls.manifest = R.Pilot.prepare()

    def test_billing_and_quota_block_before_first_attempt(self):
        for patch in (dict(billing_enabled=True), dict(tier="Paid"), dict(remaining_rpd=5),
                      dict(available_rpm=1), dict(available_tpm=1000),
                      dict(checked_at=(datetime.now(timezone.utc)-timedelta(minutes=6)).isoformat())):
            with self.subTest(patch=patch), sqlite3.connect(":memory:") as db:
                with self.assertRaises(ValueError):
                    R.run(db, self.labels, self.bodies, self.manifest, dict(proof(), **patch),
                          "fake_test_credential", send=lambda *_: self.fail("transport called"))

    def test_success_and_reservations(self):
        keys = list(self.bodies)
        sends, delays = [], []
        with sqlite3.connect(":memory:") as db:
            def transport(body, key):
                case = keys[len(sends)]
                self.assertEqual(body, self.bodies[case]["body"])
                self.assertEqual(db.execute("select state from attempts where case_id=?", (case,)).fetchone()[0],
                                 "reserved")
                sends.append(case)
                worksheet = dict(request_hash=self.bodies[case]["binding"], effects=[],
                                 questions=[], non_engagement=None)
                reply = dict(modelVersion=R.Pilot.MODEL, usageMetadata=dict(promptTokenCount=500,
                             candidatesTokenCount=50,totalTokenCount=550),
                             candidates=[dict(finishReason="STOP", content=dict(parts=[dict(text=encode(worksheet).decode())]))])
                return 200, encode(reply)
            R.run(db, self.labels, self.bodies, self.manifest, proof(), "fake_test_credential",
                  send=transport, delay=delays.append)
            self.assertEqual(sends, keys)
            self.assertEqual(delays, [20] * 5)
            self.assertEqual(db.execute("select distinct state from attempts").fetchall(), [("worksheet",)])

    def test_no_retry_after_http_failure_or_uncertain_send(self):
        for status in (400, 403, 429, 503, None):
            with self.subTest(status=status), sqlite3.connect(":memory:") as db:
                sends = []
                def transport(body, key):
                    sends.append(body)
                    if status is None:
                        raise TimeoutError()
                    return status, None
                with self.assertRaises(R.StopPilot):
                    R.run(db, self.labels, self.bodies, self.manifest, proof(), "fake_test_credential",
                          send=transport, delay=lambda _: self.fail("should stop"))
                self.assertEqual(len(sends), 1)
                self.assertEqual(dict(db.execute("select state,count(*) from attempts group by state")),
                                 {"stopped":1, "unrun":5})

    def test_revision_sends_only_revised_pins_with_new_verification(self):
        labels, revised, manifest = R.Pilot.prepare_revision()
        allowed = dict(proof(), manifest_pin=R.Pilot.REVISION_PIN)
        with sqlite3.connect(":memory:") as db:
            with self.assertRaisesRegex(ValueError, "^verification_source$"):
                R.run(db, labels, revised, manifest, proof(), "fake_test_credential",
                      send=lambda *_: self.fail("old approval allowed"))
        with sqlite3.connect(":memory:") as db:
            with self.assertRaisesRegex(ValueError, "^pinned_body$"):
                R.run(db, labels, self.bodies, manifest, allowed, "fake_test_credential",
                      send=lambda *_: self.fail("old body allowed"))
        with sqlite3.connect(":memory:") as db:
            sent = []
            def transfer(body, key):
                case = list(revised)[len(sent)]
                self.assertEqual(body, revised[case]["body"])
                sent.append(case)
                reply = dict(modelVersion=R.Pilot.MODEL,
                             usageMetadata=dict(promptTokenCount=500, candidatesTokenCount=50, totalTokenCount=550),
                             candidates=[dict(finishReason="STOP", content=dict(parts=[dict(text=encode(
                                 dict(request_hash=revised[case]["binding"], effects=[], questions=[],
                                      non_engagement=None)).decode())]))])
                return 200, encode(reply)
            R.run(db, labels, revised, manifest, allowed, "fake_test_credential", send=transfer, delay=lambda _:None)
            self.assertEqual(sent, list(revised))
            self.assertEqual(db.execute("select manifest from admission").fetchone()[0], R.Pilot.REVISION_PIN)

    def test_question_contract_dispatch_and_parser(self):
        from test_contribution_question_contract import reply
        labels, bodies, manifest = R.Contract.prepare()
        allowed = dict(proof(), manifest_pin=R.Contract.PIN)
        with sqlite3.connect(":memory:") as db:
            with self.assertRaisesRegex(ValueError, "^verification_source$"):
                R.run(db, labels, bodies, manifest, dict(proof(), manifest_pin=R.Pilot.REVISION_PIN),
                      "fake_test_credential", send=lambda *_: self.fail("prior admission passed"))
        with sqlite3.connect(":memory:") as db:
            sends = []
            def transport(body, key):
                case = R.Pilot.CASE_IDS[len(sends)]
                self.assertEqual(body, bodies[case]["body"])
                sends.append(case)
                response = dict(modelVersion=R.Pilot.MODEL,
                    usageMetadata=dict(promptTokenCount=500,candidatesTokenCount=50,totalTokenCount=550),
                    candidates=[dict(finishReason="STOP",content=dict(parts=[
                        dict(text=encode(reply(case,bodies[case])).decode())]))])
                return 200, encode(response)
            R.run(db, labels, bodies, manifest, allowed, "fake_test_credential",
                  send=transport, delay=lambda _:None)
            self.assertEqual(tuple(sends), R.Pilot.CASE_IDS)
            from contribution_trial import parse
            statuses = [parse(row[0])["status"] for row in
                        db.execute("select worksheet from attempts order by case_id")]
            self.assertEqual(statuses, ["draft", "draft", "needs_evidence", "needs_evidence", "draft", "draft"])
            self.assertEqual(db.execute("select manifest from admission").fetchone()[0], R.Contract.PIN)

    def test_local_effect_id_manifest_and_round_trip(self):
        from test_contribution_local_effect_ids import reply, without_ids
        from contribution_trial import parse
        labels, bodies, manifest = R.Contract.prepare_local_ids()
        _, previous, _ = R.Contract.prepare()
        allowed = dict(proof(), manifest_pin=R.Contract.LOCAL_IDS_PIN)
        with sqlite3.connect(":memory:") as db:
            with self.assertRaisesRegex(ValueError, "^verification_source$"):
                R.run(db, labels, bodies, manifest, dict(proof(), manifest_pin=R.Contract.PIN),
                      "fake_test_credential", send=lambda *_: self.fail("prior admission passed"))
        with sqlite3.connect(":memory:") as db:
            with self.assertRaisesRegex(ValueError, "^pinned_body$"):
                R.run(db, labels, previous, manifest, allowed, "fake_test_credential",
                      send=lambda *_: self.fail("prior body sent"))
        with sqlite3.connect(":memory:") as db:
            sent = []
            def transfer(body, key):
                case = R.Pilot.CASE_IDS[len(sent)]
                self.assertEqual(body, bodies[case]["body"])
                sent.append(case)
                first = without_ids(reply(case,bodies[case]))
                envelope = dict(modelVersion=R.Pilot.MODEL,
                    usageMetadata=dict(promptTokenCount=500,candidatesTokenCount=50,totalTokenCount=550),
                    candidates=[dict(finishReason="STOP",content=dict(parts=[dict(text=encode(first).decode())]))])
                return 200, encode(envelope)
            R.run(db, labels, bodies, manifest, allowed, "fake_test_credential", send=transfer, delay=lambda _:None)
            self.assertEqual(tuple(sent), R.Pilot.CASE_IDS)
            results = [parse(row[0]) for row in db.execute("select worksheet from attempts order by case_id")]
            self.assertEqual([x["status"] for x in results],
                             ["draft","draft","needs_evidence","needs_evidence","draft","draft"])
            self.assertEqual(results[4]["effect_ids"], ["effect-1","effect-2"])
            self.assertEqual(results[4]["response"]["effects"][1]["candidates"], ["10.1.1.a"])
            self.assertEqual(db.execute("select manifest from admission").fetchone()[0], R.Contract.LOCAL_IDS_PIN)

    def test_measurement_contract_manifest_and_round_trip(self):
        from test_contribution_local_measurement_questions import model_only, reply, without_ids
        from contribution_trial import parse
        labels, bodies, manifest = R.Contract.prepare_measurements()
        _, old_bodies, _ = R.Contract.prepare_local_ids()
        allowed = dict(proof(), manifest_pin=R.Contract.MEASUREMENT_PIN)
        with sqlite3.connect(":memory:") as db:
            with self.assertRaisesRegex(ValueError, "^verification_source$"):
                R.run(db, labels, bodies, manifest, dict(proof(), manifest_pin=R.Contract.LOCAL_IDS_PIN),
                      "fake_test_credential", send=lambda *_: self.fail("prior admission passed"))
        with sqlite3.connect(":memory:") as db:
            with self.assertRaisesRegex(ValueError, "^pinned_body$"):
                R.run(db, labels, old_bodies, manifest, allowed, "fake_test_credential",
                      send=lambda *_: self.fail("prior body sent"))
        with sqlite3.connect(":memory:") as db:
            sent = []
            def transfer(body, key):
                case = R.Pilot.CASE_IDS[len(sent)]
                self.assertEqual(body, bodies[case]["body"])
                sent.append(case)
                first = model_only(without_ids(reply(case,bodies[case])),bodies[case]["binding"])
                env = dict(modelVersion=R.Pilot.MODEL,
                    usageMetadata=dict(promptTokenCount=500,candidatesTokenCount=50,totalTokenCount=550),
                    candidates=[dict(finishReason="STOP",content=dict(parts=[dict(text=encode(first).decode())]))])
                return 200, encode(env)
            R.run(db, labels, bodies, manifest, allowed, "fake_test_credential", send=transfer, delay=lambda _:None)
            self.assertEqual(tuple(sent), R.Pilot.CASE_IDS)
            results = [parse(row[0]) for row in db.execute("select worksheet from attempts order by case_id")]
            self.assertEqual([x["status"] for x in results],
                             ["draft","draft","needs_evidence","needs_evidence","draft","draft"])
            self.assertEqual([x["key"] for x in results[2]["review_questions"]], ["time_hours"])
            self.assertNotIn("questions", results[2]["response"])
            self.assertTrue(results[3]["response"]["effects"][0]["question"])
            self.assertEqual(db.execute("select manifest from admission").fetchone()[0], R.Contract.MEASUREMENT_PIN)

    def test_wrong_model_cannot_continue(self):
        reply = dict(modelVersion="gemini-other")
        with sqlite3.connect(":memory:") as db:
            with self.assertRaises(R.StopPilot):
                R.run(db, self.labels, self.bodies, self.manifest, proof(), "fake_test_credential",
                      send=lambda *_:(200,encode(reply)), delay=lambda _: self.fail("should stop"))
            self.assertEqual(dict(db.execute("select state,count(*) from attempts group by state")),
                             {"stopped":1, "unrun":5})


if __name__ == "__main__":
    unittest.main()
