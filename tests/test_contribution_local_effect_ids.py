"""Offline tests of model-free effect IDs and the revised privacy instruction."""
from copy import deepcopy
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import prepare_contribution_question_contract as C
from contribution_trial import parse, require
from contribution_trial_request import encode
from test_contribution_question_contract import reply


def without_ids(response):
    return {**response, "effects":[{k:v for k,v in effect.items() if k != "id"} for effect in response["effects"]]}


def validate(labels, row, response):
    return C.worksheet(row["case"], labels, row["rubric_hash"], encode(response), local_ids=True)


def assess():
    labels, bodies, manifest = C.prepare_local_ids()
    archived = {x["case"]:x for x in C.load(C.Pilot.FIX / "question-contract-first-responses.json")["attempts"]}
    observations = []
    for case, row in bodies.items():
        mock = without_ids(reply(case, row))
        sheet = validate(labels, row, mock)
        require(sheet["response"] == mock, "raw_mock_changed")
        require(sheet["effect_ids"] == [f"effect-{i}" for i in range(1,len(mock["effects"])+1)], "local_ids")
        archived_reply = parse(archived[case]["candidate_text"])
        # An offline counterfactual only: remove IDs and rebind to the test request.
        # Preserve all other observed fields. This never changes the archived record or approves a reply.
        replay = without_ids({**archived_reply, "request_hash":row["binding"]})
        alternate = validate(labels, row, replay)
        observations.append(dict(case=case, mock_status=sheet["status"], local_ids=sheet["effect_ids"],
                                 mock_flags=sheet["flags"], review_required=sheet["review_required"],
                                 mock_candidates=[e["candidates"] for e in sheet["response"]["effects"]],
                                 archived_first_rejection=archived[case]["worksheet_error"],
                                 counterfactual_status=alternate["status"], counterfactual_flags=alternate["flags"],
                                 counterfactual_candidates=[e["candidates"] for e in alternate["response"]["effects"]]))
    return dict(manifest_pin=C.LOCAL_IDS_PIN, execution_approved=manifest["execution_approved"],
                provider_requests=0, provider_tokens=0, provider_cost_usd=0, cases=observations)


class LocalEffectIDsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.labels, cls.bodies, _ = C.prepare_local_ids()

    def setUp(self):
        for name in ("socket.create_connection", "http.client.HTTPSConnection"):
            guard = patch(name, side_effect=AssertionError("network forbidden"))
            guard.start()
            self.addCleanup(guard.stop)

    def test_all_six_expected_worksheets_and_counterfactual_replay(self):
        report = assess()
        self.assertEqual(report, C.load(C.Pilot.FIX / "local-effect-ids-offline.json"))
        self.assertFalse(report["execution_approved"])
        self.assertEqual([r["mock_status"] for r in report["cases"]],
                         ["draft","draft","needs_evidence","needs_evidence","draft","draft"])
        self.assertTrue(all(r["review_required"] for r in report["cases"]))
        p05 = report["cases"][4]
        self.assertEqual(p05["local_ids"], ["effect-1","effect-2"])
        self.assertEqual(p05["mock_candidates"], [["1.1.2.a"],["10.1.1.a"]])
        self.assertEqual(p05["counterfactual_candidates"], [["1.1.2.a"],["10.1.1.b","10.1.1.c"]])
        self.assertEqual(p05["counterfactual_status"], "needs_evidence")

    def test_all_six_body_schemas_omit_output_ids_and_preserve_controls(self):
        _, old, _ = C.prepare()
        for key,row in self.bodies.items():
            with self.subTest(case=key):
                body = parse(row["body"])
                schema = body["generationConfig"]["responseJsonSchema"]
                env = parse(body["contents"][0]["parts"][0]["text"])
                self.assertEqual(schema, env["body"]["schema"])
                self.assertEqual(body["generationConfig"]["candidateCount"], 1)
                self.assertEqual(schema["properties"]["request_hash"], {"type":"string"})
                for branch in schema["properties"]["effects"]["items"]["anyOf"]:
                    self.assertNotIn("id", branch["properties"])
                    self.assertNotIn("id", branch["required"])
                    self.assertNotIn("actor", branch["properties"])
                    self.assertEqual(branch["properties"]["refs"]["items"]["enum"], C.observation_ids(row["case"]))
                self.assertEqual(schema["properties"]["questions"]["items"]["properties"]["key"]["enum"],
                                 list(C.QUESTION_KEYS))
                self.assertNotEqual(row["binding"], old[key]["binding"])
                for item in ("10.1.1.a","10.1.1.b","10.1.1.c","1.1.2.a"):
                    self.assertIn(item, env["body"]["instructions"])

    def test_extra_id_and_old_binding_cannot_be_accepted(self):
        _, old, _ = C.prepare()
        for key,row in self.bodies.items():
            with self.subTest(case=key):
                mock = without_ids(reply(key,row))
                with self.assertRaisesRegex(ValueError, "^request_binding$"):
                    validate(self.labels,row,{**mock,"request_hash":old[key]["binding"]})
                if mock["effects"]:
                    mock["effects"][0]["id"] = "7.1.1.a"
                    with self.assertRaisesRegex(ValueError, "^effect_fields$"):
                        validate(self.labels,row,mock)

    def test_local_ids_do_not_bypass_clarification_actor_or_duplicates(self):
        row = self.bodies["P04"]
        mock = without_ids(reply("P04",row))
        mock["effects"][0]["question"] = None
        with self.assertRaisesRegex(ValueError, "^mapping_question$"):
            validate(self.labels,row,mock)
        row = self.bodies["P06"]
        mock = without_ids(reply("P06",row))
        mock["effects"][0]["refs"] = ["third-party"]
        with self.assertRaisesRegex(ValueError, "^actor_observation_refs$"):
            validate(self.labels,row,mock)
        row = self.bodies["P01"]
        mock = without_ids(reply("P01",row))
        mock["effects"].append(deepcopy(mock["effects"][0]))
        validated = validate(self.labels,row,mock)
        self.assertEqual(validated["effect_ids"], ["effect-1","effect-2"])
        self.assertIn("duplicate_effect:effect-2", validated["flags"])
        self.assertEqual(validated["status"], "needs_evidence")
        self.assertEqual(validated["response"], mock)


if __name__ == "__main__":
    unittest.main()
