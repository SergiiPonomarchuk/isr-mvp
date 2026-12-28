"""Prepare a count-and-digest manifest for the sandbox history import. Offline only."""
from profile_data import relations
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import re

from restore_firestore import RecoveryError, archive_files, document_path, require, to_value, unique_keys

PROJECT = "demo-isr-sandbox"
HOST = "127.0.0.1:8089"
ROOT = Path(__file__).resolve().parents[1]
KEPT = {
    "users", "user_vectors", "actions", "discussions", "discussions__messages",
    "issues", "issue_vectors", "microcommunities", "microcommunity_members",
}
EXCLUDED = {"analyzer_logs", "geocode_cache", "issue_drafts", "user_packs"}
AUTH_FIELDS = {
    "email", "emailaddress", "emailverified", "password", "passwordhash", "passwordsalt",
    "token", "idtoken", "accesstoken", "refreshtoken", "secret", "apikey", "phonenumber",
    "providerdata", "googleuid", "authuid",
}
SANDBOX_FIELDS = {"sandboxeligible", "sandboxpreview"}
PRIMARY_ACTORS = {
    "actions": "uid", "discussions": "creator_uid", "discussions__messages": "uid",
    "issues": "submitter_id", "microcommunity_members": "user_id",
}


def target(project, host):
    require(project == PROJECT and host == HOST, "Only the isolated sandbox emulator target is allowed.")
    config = json.loads((ROOT / "firebase.sandbox-emulator.json").read_bytes())
    firestore = config["emulators"]["firestore"]
    require(firestore == {"host": "127.0.0.1", "port": 8089}
            and config["firestore"]["rules"] == "firestore.sandbox-emulator.rules",
            "Sandbox configuration does not match the import target.")
    return {"project": PROJECT, "host": HOST, "database": "(default)"}


def profile_roster(path):
    raw = path.read_bytes()
    entries = json.loads(raw, object_pairs_hook=unique_keys)
    require(type(entries) is dict and len(entries) == 9150, "Roster must contain 9,150 profiles.")
    require(all(re.fullmatch(r"[1-9][0-9]{0,8}", key) and type(row) is dict
                and str(row.get("uid")) == key for key, row in entries.items()),
            "Roster identities do not match their keys.")
    return set(entries), hashlib.sha256(raw).hexdigest()


def project_fields(value, removed, references):
    if isinstance(value, str):
        require(not re.match(r"^projects/[^/]+/databases/[^/]+/documents/", value),
                "Absolute document reference in the archive.")
        return value
    if isinstance(value, list):
        return [project_fields(item, removed, references) for item in value]
    if not isinstance(value, dict):
        return value
    if "__type" in value:
        to_value(value)
        if value["__type"] == "reference":
            references.add(document_path(value["path"]))
        return value
    clean = {}
    for key, item in value.items():
        normalized = re.sub(r"[^a-z0-9]", "", key.lower())
        if normalized in AUTH_FIELDS:
            removed[normalized] += 1
        elif normalized in SANDBOX_FIELDS:
            removed["source_sandbox_flag"] += 1
        else:
            clean[key] = project_fields(item, removed, references)
    return clean


def check_actors(bucket, data, roster):
    primary = PRIMARY_ACTORS.get(bucket)
    if primary:
        require(str(data.get(primary)) in roster, "Primary history actor is outside the seed roster.")
    if bucket == "users":
        social = data.get("socialRelations", [])
        require(type(social) is list and all(str(x.get("id")) in roster and str(x.get("relative")) in roster
                for x in social), "Social relation is outside the seed roster.")
        return len(social)
    if bucket == "discussions":
        require(all(str(uid) in roster for uid in data.get("participants", [])),
                "Discussion participant is outside the seed roster.")
    if bucket == "issues":
        require(all(str(uid) in roster for uid in (data.get("votes") or {})),
                "Historical voter is outside the seed roster.")
    return 0


def prepare(archive, roster_file, destination, *, visit=None):
    roster, roster_digest = profile_roster(roster_file)
    files = {file.stem: (file, count) for file, count in archive_files(archive)}
    require(set(files) == KEPT | EXCLUDED, "Unexpected source collection set.")
    archive_meta = (archive / "manifest.json").read_bytes()
    manifest = json.loads(archive_meta, object_pairs_hook=unique_keys)
    require(manifest.get("target") == "LIVE (read-only)" and manifest.get("finished_utc"),
            "Expected a complete historical read-only archive.")
    included, excluded, removed = Counter(), Counter(), Counter()
    seen, selected, references = set(), set(), set()
    users, vectors = set(), set()
    public_ids, member_publics = set(), set()
    parents, action_targets = set(), Counter()
    by_bucket = defaultdict(set)
    hashes, projected = {}, {}
    relation_count = 0

    for bucket, (file, count) in sorted(files.items()):
        source_hash, projection_hash = hashlib.sha256(), hashlib.sha256()
        actual = 0
        with file.open("rb") as stream:
            for actual, line in enumerate(stream, 1):
                source_hash.update(line)
                try:
                    row = json.loads(line, object_pairs_hook=unique_keys)
                    require(type(row) is dict and set(row) == {"path", "data"} and type(row["data"]) is dict,
                            "Expected a document row.")
                    path = document_path(row["path"])
                    parts = path.split("/")
                    require("__".join(parts[::2]) == bucket and path not in seen,
                            "Duplicate or misfiled document path.")
                    seen.add(path)
                    key = parts[-1]
                    if bucket in EXCLUDED or (bucket == "users" and key not in roster):
                        excluded[bucket] += 1
                        continue
                    data = project_fields(row["data"], removed, references)
                    if bucket in {"users", "user_vectors"}:
                        require(key in roster and str(data.get("uid")) == key, "Invalid seeded profile identity.")
                        (users if bucket == "users" else vectors).add(key)
                    if bucket == "users":
                        data["sandboxEligible"] = True
                        if "socialRelations" in data:
                            data["socialRelations"] = relations(data["socialRelations"])
                    relation_count += check_actors(bucket, data, roster)
                    if bucket == "discussions__messages":
                        parents.add("/".join(parts[:-2]))
                    if bucket == "microcommunities":
                        public_ids.add(str(data["microcommunity_id"]))
                    if bucket == "microcommunity_members":
                        member_publics.add(str(data["microcommunity_id"]))
                    if bucket == "actions":
                        action_targets[str(data.get("issue_id") or "")] += 1
                    by_bucket[bucket].add(path)
                    selected.add(path)
                    included[bucket] += 1
                    # JSON encoding preserves signed zero. No projected documents are emitted.
                    projection_hash.update(json.dumps({"path": path, "data": data}, sort_keys=True,
                                                       ensure_ascii=True, separators=(",", ":")).encode("ascii") + b"\n")
                except (ValueError, TypeError, KeyError, OverflowError, AttributeError, RecoveryError):
                    raise RecoveryError(f"Invalid source record in {bucket} at line {actual}.") from None
                if visit is not None:
                    visit(path, data)
        require(actual == count, "Source collection count changed.")
        hashes[bucket] = source_hash.hexdigest()
        if bucket in KEPT:
            projected[bucket] = projection_hash.hexdigest()

    require(users == vectors == roster, "Incomplete profile or vector roster coverage.")
    require(excluded["users"] == 1, "Expected one extra user outside the seed roster.")
    require(parents <= by_bucket["discussions"], "A nested message lacks its source parent.")
    require(member_publics <= public_ids, "A membership lacks its source public.")
    require(references <= selected, "A typed reference would leave the selected dataset.")
    issues = {path.split("/")[-1] for path in by_bucket["issues"]}
    discussions = {path.split("/")[-1] for path in by_bucket["discussions"]}
    require(set(action_targets) - {""} <= issues | discussions, "An action topic has no source document.")
    require({path.split("/")[-1] for path in by_bucket["issue_vectors"]} <= issues, "An issue vector lacks its issue.")
    return {
        "version": "d2-sandbox-history-preflight-1",
        "target": destination,
        "writes_performed": 0,
        "source_finished_utc": manifest["finished_utc"],
        "source_manifest_sha256": hashlib.sha256(archive_meta).hexdigest(),
        "roster_sha256": roster_digest,
        "source_documents": manifest["total"],
        "selected_documents": sum(included.values()),
        "documents_by_collection": dict(included),
        "excluded_by_collection": dict(excluded),
        "redacted_field_counts": dict(removed),
        "social_relationship_records": relation_count,
        "historical_shape": {
            "discussion_only_topics": len(discussions - issues),
            "actions_without_topic": action_targets[""],
            "actions_linked_to_discussion_only": sum(action_targets[key] for key in discussions - issues),
            "typed_reference_targets": len(references),
        },
        "source_collection_sha256": hashes,
        "projected_collection_sha256": projected,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backup", type=Path, required=True)
    parser.add_argument("--project", required=True)
    parser.add_argument("--firestore-host", required=True)
    args = parser.parse_args()
    try:
        destination = target(args.project, args.firestore_host)
        print(json.dumps(prepare(args.backup, ROOT / "db/profiles.json", destination), sort_keys=True, indent=2))
    except RecoveryError as error:
        parser.exit(2, f"Sandbox preflight refused. {error}" + chr(10))
    except (OSError, ValueError, KeyError, TypeError):
        parser.exit(2, "Sandbox preflight refused. Check the private archive." + chr(10))


if __name__ == "__main__":
    main()
