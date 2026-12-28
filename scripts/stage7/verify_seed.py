"""Compare the pinned synthetic archive with read-only sandbox snapshots."""

import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from rehearse_d2_sandbox_history import COUNT, PIN, ROOT, SandboxEmulator
import prepare_d2_sandbox_history as preflight
from profile_data import relation_type
import restore_firestore as recovery


def verify(archive):
    pinned = json.loads(PIN.read_bytes())
    expected = {}

    def collect(path, data):
        expected[path] = recovery.digest(recovery.to_fields(data, root=ROOT))

    proof = preflight.prepare(
        archive, preflight.ROOT / "db/profiles.json", pinned["target"], visit=collect
    )
    recovery.require(proof == pinned and len(expected) == COUNT, "Pinned archive mismatch.")
    receipts = {}
    mismatch = Counter()
    missing = Counter()
    emulator = SandboxEmulator()
    try:
        names = sorted(expected)
        for start in range(0, len(names), 50):
            pending = set(names[start:start + 50])
            for result in emulator.post("batchGet", {
                "documents": [ROOT + "/" + path for path in sorted(pending)]
            }):
                doc = result.get("found")
                name = doc["name"] if doc else result.get("missing", "")
                path = name.removeprefix(ROOT + "/")
                recovery.require(path in pending, "Unexpected or duplicate read response.")
                pending.remove(path)
                bucket = "__".join(path.split("/")[::2])
                if not doc:
                    missing[bucket] += 1
                    continue
                actual = recovery.digest(doc.get("fields", {}))
                comparable = actual
                if bucket == "users" and actual != expected[path]:
                    # Legacy checkpoints keep the original typed bytes and version receipt.
                    # Only a known in-law spelling may differ from the new seed projection.
                    items = doc["fields"].get("socialRelations", {}).get("arrayValue", {}).get("values", [])
                    for item in items:
                        label = item.get("mapValue", {}).get("fields", {}).get("type", {})
                        if "stringValue" in label:
                            label["stringValue"] = relation_type(label["stringValue"])
                    comparable = recovery.digest(doc["fields"])
                if comparable != expected[path]:
                    mismatch[bucket] += 1
                receipts[path] = [doc["createTime"], doc["updateTime"], actual.hex()]
            recovery.require(not pending, "Incomplete read-only batch.")
    finally:
        emulator.close()

    digest = hashlib.sha256()
    for path, receipt in sorted(receipts.items()):
        digest.update(recovery.wire_bytes([path, *receipt]) + bytes([10]))
    return {
        "required": COUNT,
        "read": len(receipts),
        "matches_archive": len(receipts) - mismatch.total(),
        "missing_by_collection": dict(missing),
        "changed_by_collection": dict(mismatch),
        "path_version_and_typed_data_sha256": digest.hexdigest(),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backup", type=Path, required=True)
    parser.add_argument("--compare", type=Path)
    args = parser.parse_args()
    result = verify(args.backup)
    if args.compare:
        result["matches_before"] = result == json.loads(args.compare.read_bytes())
    print(json.dumps(result, sort_keys=True), flush=True)
    return int(result["matches_archive"] != COUNT or result.get("matches_before") is False)


if __name__ == "__main__":
    raise SystemExit(main())
