"""No credentials or running database are used."""
import os
import unittest
from unittest.mock import patch

from scripts.stage3.seed_population import CohortEmulator, Disposable, fields_size, value_size
from restore_firestore import RecoveryError


class PopulationSizeTests(unittest.TestCase):
    def test_fire_fields(self):
        self.assertEqual(fields_size({"a": {"stringValue": "ab"}}), 32 + 2 + 3)
        self.assertEqual(value_size({"arrayValue": {"values": [
            {"nullValue": None}, {"integerValue": "1"}, {"booleanValue": True}]}}), 10)
        self.assertEqual(value_size({"mapValue": {"fields": {}}}), 32)
        self.assertEqual(value_size({"mapValue": {"fields": {
            "__type__": {"stringValue": "__vector__"},
            "value": {"arrayValue": {"values": [{"doubleValue": 0.25}]}}}}}), 8)
        with self.assertRaises(KeyError):
            value_size({"unexpected": 1})

    def test_forbid_other_targets(self):
        for host, project in [("127.0.0.1:8089", "demo-isr-sandbox"),
                              ("127.0.0.1:18159", "other"), ("", "")]:
            with patch.dict(os.environ, FIRESTORE_EMULATOR_HOST=host, GCLOUD_PROJECT=project):
                with self.assertRaises(RecoveryError):
                    Disposable()
                with self.assertRaises(RecoveryError):
                    CohortEmulator()
