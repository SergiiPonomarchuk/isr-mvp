"""Stage 3B.2 only. Measure the pinned projection, then seed a disposable subset."""

import argparse
import base64
from collections import Counter
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from rehearse_d2_sandbox_history import PIN, ROOT, SandboxEmulator
import prepare_d2_sandbox_history as preflight
import restore_firestore as recovery


class Disposable(SandboxEmulator):
    host = "127.0.0.1:18159"


def string_size(value):
    return len(value.encode("utf-8")) + 1


def fields_size(fields):
    return 32 + sum(string_size(k) + value_size(v) for k, v in fields.items())


def value_size(field):
    (kind, value), = field.items()
    if kind == "stringValue":
        return string_size(value)
    if kind == "mapValue":
        fields = value.get("fields", {})
        if fields.get("__type__") == {"stringValue": "__vector__"}:
            return 8 * len(fields["value"]["arrayValue"].get("values", []))
        return fields_size(fields)
    if kind == "arrayValue":
        return sum(map(value_size, value.get("values", [])))
    if kind == "bytesValue":
        return len(base64.b64decode(value))
    return {"booleanValue": 1, "nullValue": 1, "integerValue": 8, "doubleValue": 8,
            "timestampValue": 8, "geoPointValue": 16}[kind]


def prepare(archive):
    pinned = json.loads(PIN.read_bytes())
    sizes = Counter()
    selected = {}

    def collect(path, data):
        bucket = "__".join(path.split("/")[::2])
        fields = recovery.to_fields(data, root=ROOT)
        sizes[bucket] += 16 + sum(map(string_size, path.split("/"))) + fields_size(fields)
        if bucket == "users":
            selected[path] = data
        elif bucket == "discussions":
            selected[path] = {k: data[k] for k in ("topic",) if k in data}

    proof = preflight.prepare(archive, preflight.ROOT / "db/profiles.json", pinned["target"], visit=collect)
    recovery.require(proof == pinned and len(selected) == 9150 + 194, "Wrong sandbox snapshot.")
    print(json.dumps({"pinned": pinned["selected_documents"], "document_bytes": sizes,
                      "total": sizes.total()}, sort_keys=True), flush=True)
    return selected


def run(archive):
    emulator = Disposable()
    try:
        selected = prepare(archive)
        state = emulator.post("listCollectionIds", {"pageSize": 1})
        recovery.require(not state.get("collectionIds") and not state.get("nextPageToken"),
                         "Disposable sandbox must be empty.")
        paths = sorted(selected)
        for start in range(0, len(paths), 60):
            docs, expected = [], {}
            for path in paths[start:start + 60]:
                fields = recovery.to_fields(selected[path], root=ROOT)
                docs.append({"name": ROOT + "/" + path, "fields": fields})
                expected[path] = recovery.digest(fields)
            recovery.require(len(recovery.wire_bytes(docs)) < recovery.LIMIT, "Batch size exceeded.")
            emulator.restore_batch(docs, expected)
        print("Read back all 9150 sandbox profiles and 194 title documents.")
    finally:
        emulator.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backup", type=Path, required=True)
    run(parser.parse_args().backup)
