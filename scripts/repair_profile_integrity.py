"""Replay a verified Windows snapshot. Offline by default. Only the owner runs live apply."""
import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import struct
import zlib

from profile_data import relations

PROJECT = "project-a3d59130-5adf-4677-9e2"
ROOT = f"projects/{PROJECT}/databases/(default)/documents/"
PINS = {
    "users": (9151, "99616d14de54f530eae852eb2b9a6a40ec7ae05a40382c3b3ddc6627a3035f5a"),
    "user_packs": (37, "8c0c40767b7969786c350ccdc83f45349c14dccdf74cb04fb7cbe0c3245506bf"),
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def frames(stream):
    while header := stream.read(4):
        size, = struct.unpack(">I", header)
        require(0 < size < 256 * 1024**2, "Invalid snapshot frame")
        data = stream.read(size)
        require(len(data) == size, "Incomplete snapshot")
        yield data


def snapshot(folder, collection):
    from io import BytesIO
    import win32crypt
    from google.cloud.firestore_v1.types import Document
    count = 0
    digest = hashlib.sha256()
    with (folder / (collection + ".dpapi")).open("rb") as stream:
        for blob in frames(stream):
            page = zlib.decompress(win32crypt.CryptUnprotectData(blob, None, None, None, 1)[1])
            digest.update(page)
            for wire in frames(BytesIO(page)):
                doc = Document.deserialize(wire)
                require(doc.name.rsplit("/", 1)[0] == ROOT + collection, "Wrong database or path")
                count += 1
                yield doc
    require((count, digest.hexdigest()) == PINS[collection], "Snapshot integrity mismatch")


def repair(field, rows):
    if field == "socialRelations":
        return relations(rows)
    require(field == "users", "Unexpected field")
    return [dict(row, socialRelations=relations(row["socialRelations"])) for row in rows]


def build(folder):
    from google.cloud.firestore_v1._helpers import decode_value
    from embedding_templates import profile_text, skill_texts
    from profile_data import job_rows
    plan, owners, mirrors, groups = {}, {}, {}, {}
    roles = 0
    counts = Counter()
    for collection in PINS:
        field = "socialRelations" if collection == "users" else "users"
        for doc in snapshot(folder, collection):
            path = doc.name[len(ROOT):]
            if collection == "users" and not path.split("/")[1].isdecimal():
                continue
            rows = decode_value(doc.fields[field], None)
            after = repair(field, rows)
            require(repair(field, after) == after, "Non-idempotent change")
            if collection == "users":
                uid = path.split("/")[1]
                person = {key: decode_value(doc.fields[key], None) for key in ("post", "skills", "uid")}
                require(uid == str(person["uid"]), "Unexpected user key")
                roles += bool(job_rows(person["post"]))
                owners[uid] = (person["post"], rows)
                old = dict(person, socialRelations=rows)
                new = dict(person, socialRelations=after)
                require(profile_text(old) == profile_text(new) and skill_texts(old) == skill_texts(new),
                        "Embedding inputs changed")
                counts["labels"] += sum(a != b for a, b in zip(rows, after))
            else:
                users = []
                for row in rows:
                    uid = str(row["uid"])
                    require(uid not in mirrors, "Duplicate pack member")
                    mirrors[uid] = (row["post"], row["socialRelations"])
                    if "users/" + uid in plan:
                        users.append("users/" + uid)
                if users:
                    groups[path] = users + [path]
            if rows != after:
                plan[path] = (field, rows, after, doc.update_time)
                counts[collection] += 1
    require(owners == mirrors and len(owners) == 9150 and roles == 5016, "Unexpected roster")
    require(counts == {"labels": 5204, "users": 3336, "user_packs": 21}, "Unexpected scope")
    require(set(plan) == {p for g in groups.values() for p in g}, "Incomplete group")
    return plan, list(groups.values())


def state(row, entry):
    field, before, after, when = entry
    require(row.exists, "Document disappeared")
    if row.get(field) == after:
        return "complete"
    require(row.get(field) == before and row.update_time == when, "Document drift, stop and re-audit")
    return "pending"


def run(db, plan, groups, apply=False):
    pending = []
    for paths in groups:
        results = set()
        for collection, field in (("users", "socialRelations"), ("user_packs", "users")):
            refs = [db.document(p) for p in paths if p.startswith(collection + "/")]
            seen = set()
            for snap in db.get_all(refs, field_paths=[field], retry=None, timeout=90):
                path = snap.reference.path
                results.add(state(snap, plan[path]))
                seen.add(path)
            require(seen == {ref.path for ref in refs}, "Missing read-back")
        require(len(results) == 1, "Partial pack, stop and re-audit")
        if results == {"pending"}:
            pending.append(paths)
    print("Pending documents", sum(map(len, pending)))
    if not apply or not pending:
        return
    for paths in pending:
        batch = db.batch()
        for path in paths:
            field, _, after, when = plan[path]
            batch.update(db.document(path), {field: after}, option=db.write_option(last_update_time=when))
        batch.commit(retry=None, timeout=90)
    # Each batch atomically updates one pack and exactly its changed source rows.
    verify(db, plan, groups)


def verify(db, plan, groups):
    for paths in groups:
        for field, targets in (("socialRelations", paths[:-1]), ("users", paths[-1:])):
            seen = set()
            for snap in db.get_all([db.document(p) for p in targets], field_paths=[field], retry=None, timeout=90):
                path = snap.reference.path
                require(state(snap, plan[path]) == "complete", "Read-back differs")
                seen.add(path)
            require(seen == set(targets), "Missing verification")
    print("Verified", len(plan), "documents")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path)
    parser.add_argument("--project", choices=[PROJECT])
    parser.add_argument("--i-know-this-is-live", action="store_true")
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    if args.apply or args.project or args.i_know_this_is_live:
        require(args.project == PROJECT and args.i_know_this_is_live and not os.getenv("FIRESTORE_EMULATOR_HOST"),
                "Explicit live target required")
    plan, groups = build(args.snapshot)
    print("Verified snapshot. 3336 users, 21 packs, 5204 labels each side, zero t1 changes.")
    if args.project:
        from google.cloud import firestore
        db = firestore.Client(project=PROJECT, database="(default)")
        run(db, plan, groups, args.apply)


if __name__ == "__main__":
    main()
