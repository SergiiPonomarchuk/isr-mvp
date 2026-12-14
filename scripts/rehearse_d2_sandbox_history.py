"""Create and verify the approved history in one disposable sandbox emulator."""
import argparse
from collections import Counter
import json
import os
from pathlib import Path
import sys

import prepare_d2_sandbox_history as preflight
import restore_firestore as recovery

ROOT = f"projects/{preflight.PROJECT}/databases/(default)/documents"
PIN = preflight.ROOT / "specs/tasks/D2-sandbox-history-preflight.json"
COUNT = 24953


class SandboxEmulator(recovery.Emulator):
    host = preflight.HOST
    root = ROOT

    def __init__(self):
        recovery.require(os.environ.get("GCLOUD_PROJECT") == preflight.PROJECT
                         and os.environ.get("FIRESTORE_EMULATOR_HOST") == self.host,
                         "The exact sandbox emulator environment is required.")
        super().__init__()


def rehearse(archive, destination):
    pinned = json.loads(PIN.read_bytes(), object_pairs_hook=recovery.unique_keys)
    recovery.require(destination == pinned["target"] and pinned["selected_documents"] == COUNT,
                     "Sandbox target or document ceiling differs from the reviewed manifest.")
    emulator = SandboxEmulator()
    try:
        current = emulator.post("listCollectionIds", {"pageSize": 1})
        recovery.require(not current.get("collectionIds") and not current.get("nextPageToken"),
                         "Sandbox rehearsal requires an empty target.")
        expected = {}

        def collect(path, data):
            fields = recovery.to_fields(data, root=ROOT)
            expected[path] = recovery.digest(fields)

        roster = preflight.ROOT / "db/profiles.json"
        proof = preflight.prepare(archive, roster, destination, visit=collect)
        recovery.require(proof == pinned and len(expected) == COUNT,
                         "Archive projection differs from the reviewed manifest.")
        print(f"Validated {COUNT:,} typed sandbox documents against the pinned archive.", flush=True)

        pending = set(expected)
        batch, size = [], 0
        verified = Counter()
        docs_verified = 0
        batches = 0

        def flush():
            nonlocal size, docs_verified, batches
            if not batch:
                return
            emulator.restore_batch(batch, expected)
            for doc in batch:
                path = doc["name"][len(ROOT)+1:]
                verified["__".join(path.split("/")[::2])] += 1
            previous = docs_verified
            docs_verified += len(batch)
            batches += 1
            batch.clear()
            size = 0
            if previous // 2500 != docs_verified // 2500:
                print(f"Created and read back {docs_verified:,} of {COUNT:,}.", flush=True)

        def write(path, data):
            nonlocal size
            fields = recovery.to_fields(data, root=ROOT)
            recovery.require(path in pending and recovery.digest(fields) == expected[path],
                             "Source changed before a sandbox create.")
            doc = {"name": ROOT + "/" + path, "fields": fields}
            length = len(recovery.wire_bytes(doc))
            recovery.require(length <= recovery.LIMIT, "Document exceeds the verified batch byte ceiling.")
            if batch and (len(batch) >= 150 or size + length > recovery.LIMIT):
                flush()
            batch.append(doc)
            size += length
            pending.remove(path)

        replay = preflight.prepare(archive, roster, destination, visit=write)
        recovery.require(replay == pinned and not pending, "Source files changed during rehearsal.")
        flush()
        recovery.require(docs_verified == COUNT and dict(verified) == pinned["documents_by_collection"],
                         "Verified sandbox collection counts differ from the reviewed manifest.")
        final = emulator.post("listCollectionIds", {"pageSize": 100})
        allowed_roots = {name.split("__")[0] for name in pinned["documents_by_collection"]}
        recovery.require(set(final.get("collectionIds", [])) == allowed_roots
                         and not final.get("nextPageToken"), "Unexpected sandbox root collections.")
        print(f"Verified all {docs_verified:,} sandbox documents in {batches} create-only batches.", flush=True)
        return {
            "version": "d2-sandbox-history-rehearsal-1",
            "target": destination,
            "source_manifest_sha256": pinned["source_manifest_sha256"],
            "empty_target_verified": True,
            "document_create_precondition": "exists=false",
            "created_documents": docs_verified,
            "read_back_documents": docs_verified,
            "verified_by_collection": dict(verified),
            "binary_create_batches": batches,
            "normal_project_connections": 0,
        }
    finally:
        emulator.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backup", required=True, type=Path)
    parser.add_argument("--project", required=True)
    parser.add_argument("--firestore-host", required=True)
    parser.add_argument("--report", required=True, type=Path)
    args = parser.parse_args()
    try:
        recovery.require(not args.report.exists() and args.report.parent.is_dir(),
                         "Use a new aggregate report path in an existing directory.")
        destination = preflight.target(args.project, args.firestore_host)
        result = rehearse(args.backup, destination)
        with args.report.open("x", encoding="ascii") as handle:
            json.dump(result, handle, sort_keys=True, indent=2)
            handle.write(chr(10))
    except recovery.RecoveryError as error:
        print(error, file=sys.stderr)
        return 1
    except Exception as error:
        print(f"Sandbox rehearsal stopped ({type(error).__name__}). Check the isolated instance.",
              file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
