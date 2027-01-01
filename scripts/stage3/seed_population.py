"""Measure the pinned projection and seed a disposable sandbox."""

import argparse
import base64
from collections import Counter
import json
import gzip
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


class CohortEmulator(SandboxEmulator):
    host = "127.0.0.1:18169"


def prepare(archive, cohort=False, full=False):
    pinned = json.loads(PIN.read_bytes())
    sizes = Counter()
    selected = {}

    def collect(path, data):
        bucket = "__".join(path.split("/")[::2])
        fields = recovery.to_fields(data, root=ROOT)
        sizes[bucket] += 16 + sum(map(string_size, path.split("/"))) + fields_size(fields)
        if cohort:
            # Only full recovery rehearsals include historical vectors.
            if full or bucket != "user_vectors":
                selected[path] = data
        elif bucket == "users":
            selected[path] = data
        elif bucket == "discussions":
            selected[path] = {k: data[k] for k in ("topic",) if k in data}

    proof = preflight.prepare(archive, preflight.ROOT / "db/profiles.json", pinned["target"], visit=collect)
    recovery.require(proof == pinned and len(selected) == (24953 if full else 15803 if cohort else 9150 + 194), "Wrong sandbox snapshot.")
    print(json.dumps({"pinned": pinned["selected_documents"], "document_bytes": sizes,
                      "total": sizes.total()}, sort_keys=True), flush=True)
    return selected


def roster_chunks(selected):
    # Same field set and document-ID order as the eligible profile query.
    fields = ("uid", "displayName", "birthDate", "skills", "geography",
              "socialRelations", "features", "post", "sandboxEligible", "gender")
    rows = [{k: data[k] for k in fields if k in data}
            for path, data in sorted(selected.items()) if path.startswith("users/")]
    recovery.require(len(rows) == 9150 and all(row["sandboxEligible"] is True for row in rows),
                     "Unexpected profile cohort.")
    chunks = {}
    for i in range(0, len(rows), 100):
        raw = json.dumps(rows[i:i+100], ensure_ascii=False, allow_nan=False,
                         separators=(",", ":")).encode("utf-8")
        body = base64.b64encode(gzip.compress(raw, compresslevel=4, mtime=0)).decode("ascii")
        recovery.require(len(raw) <= 1048576 and len(body) < 200000, "Oversized roster chunk.")
        chunks[f"sandboxRoster/{i//100:03d}"] = {"body": body}
    return chunks


def run(archive, cohort=False, roster=False, full=False):
    recovery.require(not full or (cohort and roster), "Full seed requires cohort and roster.")
    emulator = CohortEmulator() if cohort else Disposable()
    try:
        selected = prepare(archive, cohort, full)
        state = emulator.post("listCollectionIds", {"pageSize": 1})
        recovery.require(not state.get("collectionIds") and not state.get("nextPageToken"),
                         "Disposable sandbox must be empty.")
        if roster:
            recovery.require(cohort, "Roster requires a disposable cohort.")
            chunks = roster_chunks(selected)
            print("Verified roster source", len(chunks), "chunks",
                  sum(len(chunk["body"]) for chunk in chunks.values()), "encoded bytes", flush=True)
            selected.update(chunks)
        paths = sorted(selected)
        docs, expected, size = [], {}, 2
        for path in paths:
            fields = recovery.to_fields(selected.pop(path), root=ROOT)
            doc = {"name": ROOT + "/" + path, "fields": fields}
            item = len(recovery.wire_bytes(doc)) + 2
            recovery.require(item + 2 < recovery.LIMIT, "Document exceeds batch limit.")
            if docs and (len(docs) == 30 or size + item >= recovery.LIMIT):
                emulator.restore_batch(docs, expected)
                docs, expected, size = [], {}, 2
            docs.append(doc)
            expected[path] = recovery.digest(fields)
            size += item
        if docs:
            emulator.restore_batch(docs, expected)
        print(f"Read back {len(paths)} documents including 9150 profiles.")
    finally:
        emulator.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backup", type=Path, required=True)
    parser.add_argument("--cohort", action="store_true")
    parser.add_argument("--roster", action="store_true")
    parser.add_argument("--full", action="store_true")
    args = parser.parse_args()
    run(args.backup, args.cohort, args.roster, args.full)
