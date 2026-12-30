# Restore or independently recheck the immutable trial seed on loopback only.
import argparse
import json
from pathlib import Path
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from rehearse_d2_sandbox_history import PIN, ROOT, COUNT, SandboxEmulator
import prepare_d2_sandbox_history as preflight
import restore_firestore as recovery


class RecoveryCopy(SandboxEmulator):
    host = "127.0.0.1:18179"


def check_batch(client, batch, expected):
    pending = {doc["name"] for doc in batch}
    for item in client.post("batchGet", {"documents": sorted(pending)}):
        row = item.get("found", {})
        name = row.get("name")
        recovery.require(name in pending, "Missing or unexpected record.")
        path = name[len(ROOT) + 1:]
        recovery.require(recovery.digest(row.get("fields", {})) == expected[path],
                         "History differs from the immutable archive.")
        pending.remove(name)
    recovery.require(not pending, "Incomplete verification.")


def run(archive, restore):
    pin = json.loads(PIN.read_bytes(), object_pairs_hook=recovery.unique_keys)
    client = RecoveryCopy()
    try:
        if restore:
            state = client.post("listCollectionIds", {"pageSize": 1})
            recovery.require(not state.get("collectionIds") and not state.get("nextPageToken"),
                             "Restore requires an empty disposable instance.")
        # Spool sanitized records only. Verify the pin before the first create.
        with tempfile.TemporaryFile() as spool:
            expected = {}

            def collect(path, data):
                fields = recovery.to_fields(data, root=ROOT)
                expected[path] = recovery.digest(fields)
                row = {"name": ROOT + "/" + path}
                if restore:
                    row["fields"] = fields
                spool.write(recovery.wire_bytes(row) + b"\n")

            proof = preflight.prepare(archive, preflight.ROOT / "db/profiles.json",
                                      pin["target"], visit=collect)
            recovery.require(proof == pin and len(expected) == COUNT, "Unexpected backup.")
            spool.seek(0)
            print("Verified typed archive pin", COUNT, flush=True)
            batch, size = [], 0
            pending = set(expected)

            def flush():
                if not batch:
                    return
                if restore:
                    client.restore_batch(batch, expected)
                else:
                    check_batch(client, batch, expected)
                batch.clear()

            for line in spool:
                doc = json.loads(line)
                path = doc["name"][len(ROOT) + 1:]
                recovery.require(path in pending and doc["name"] == ROOT + "/" + path and
                                 (not restore or recovery.digest(doc["fields"]) == expected[path]),
                                 "Snapshot changed before processing.")
                pending.remove(path)
                if len(batch) >= 60 or size + len(line) > recovery.LIMIT:
                    flush()
                    size = 0
                recovery.require(len(line) <= recovery.LIMIT, "Oversized record.")
                batch.append(doc)
                size += len(line)
            flush()
            recovery.require(not pending, "Missing history.")
            print("Restored and verified" if restore else "Reverified", COUNT, flush=True)
    finally:
        client.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["restore", "verify"])
    parser.add_argument("--backup", required=True, type=Path)
    args = parser.parse_args()
    run(args.backup, args.action == "restore")
