"""Count the six pinned development requests. The CLI runs an offline rehearsal."""
import http.client
import json
import re
import subprocess

import contribution_count_admission as admission
import gemini_api
from pathlib import Path
from tempfile import TemporaryDirectory

from contribution_batch import INPUT, MODEL, RESOURCE, batch, count_body, manifest
from contribution_trial import TASKS, digest, encode, parse, require
from contribution_trial_sim import Simulation, write

PIN = "6732e6195c3fbbc30285ff3cb00f896d97aafff4a68d85750bfbcc79f2c73547"
HOST = "generativelanguage.googleapis.com"
PATH = "/v1beta/" + RESOURCE + ":countTokens"
MAX_RESPONSE = 65536
CASES = [f"D{i}" for i in range(1, 7)]


def prepare():
    raw = (TASKS / "Contribution-batch-manifest.json").read_bytes().replace(b"\r\n", b"\n")
    require(digest(raw) == PIN, "manifest pin")
    approved = parse(raw)
    sim = Simulation(TASKS)
    require(manifest(sim) == approved, "source or request drift")
    rows = batch(sim, "D")["batch"]["inputConfig"]["requests"]["requests"]
    cases = approved["jobs"]["D"]["cases"]
    require(len(rows) == 6 and [x["case"] for x in cases] == CASES, "development scope")
    prepared = []
    for row, case in zip(rows, cases):
        request = row["request"]
        body = encode(count_body(request))
        require(row["metadata"]["key"] == case["key"] and
                digest(encode(request)) == case["request_sha256"] and
                digest(body) == case["count_sha256"], "request pin")
        binding = dict(case=case["case"], request_sha256=case["request_sha256"],
                       count_sha256=case["count_sha256"], model=MODEL, manifest=PIN)
        prepared.append((binding, body))
    return prepared


def exchange(connection, body, key):
    """One POST on an HTTPSConnection-compatible object. Never follow a Location."""
    try:
        connection.request("POST", PATH, body=body,
                           headers={"Content-Type": "application/json", "x-goog-api-key": key})
        response = connection.getresponse()
        require(response.status == 200, "count status")
        raw = response.read(MAX_RESPONSE + 1)
        require(len(raw) <= MAX_RESPONSE, "count response size")
        reply = parse(raw)
        require(type(reply) is dict and "error" not in reply, "count response")
        return checked(reply.get("totalTokens"))
    finally:
        connection.close()


def checked(total):
    require(type(total) is int and 1 <= total <= INPUT, "count outside bounds")
    return total


def run_mock(directory, connection_factory):
    """Use one exclusive directory per mock trial. An interrupted run stays closed."""
    identity = dict(mode="mock", manifest=PIN, cases=CASES)
    return _run(Path(directory), connection_factory, "offline-placeholder", identity, prepare())


def _run(directory, connection_factory, key, identity, requests):
    directory.mkdir(exist_ok=False)
    write(directory / "identity", identity)
    for binding, body in requests:
        case = binding["case"]
        write(directory / (case + ".reserved"), binding)
        try:
            connection = connection_factory(HOST, timeout=30)
            total = exchange(connection, body, key)
        except Exception:
            write(directory / (case + ".failed"), dict(binding, status="stopped"))
            raise ValueError("count stopped at " + case) from None
        write(directory / (case + ".receipt"), dict(binding, total=total))
    hashes = [digest((directory / (case + ".receipt")).read_bytes()) for case in CASES]
    write(directory / "complete", hashes)
    return _verify(directory, identity)


def verify(directory):
    return _verify(Path(directory), dict(mode="mock", manifest=PIN, cases=CASES))


def _verify(directory, identity):
    require(parse((directory / "identity").read_bytes()) == identity, "run identity")
    hashes = parse((directory / "complete").read_bytes())
    require(type(hashes) is list and len(hashes) == 6, "incomplete")
    totals = {}
    for index, (binding, _) in enumerate(prepare()):
        case = binding["case"]
        require(not (directory / (case + ".failed")).exists(), "failed case")
        require(parse((directory / (case + ".reserved")).read_bytes()) == binding, "reservation")
        raw = (directory / (case + ".receipt")).read_bytes()
        require(digest(raw) == hashes[index], "receipt digest")
        receipt = parse(raw)
        total = checked(receipt.pop("total"))
        require(receipt == binding, "receipt identity")
        totals[case] = total
    return dict(mode=identity["mode"], model=MODEL, totals=totals,
                provider_requests=6 if identity["mode"] == "provider" else 0)


KEY_ROOT = Path("C:/isr-mvp")
RUN = Path("A:/BackUp/isr-mvp/contribution-count-D-v1")
ROOT = Path(__file__).resolve().parents[1]


def reviewed_source(revision):
    # Only the separate admission may differ in the executable source directory.
    paths = ["scripts", "functions/ai-config.js", ":(exclude)scripts/contribution_count_admission.py"]
    subprocess.run(["git", "diff", "--quiet", revision, "--", *paths], cwd=ROOT, check=True)
    subprocess.run(["git", "diff", "--quiet", "HEAD", "--", "scripts/contribution_count_admission.py"],
                   cwd=ROOT, check=True)
    subprocess.run(["git", "ls-files", "--error-unmatch", "scripts/contribution_count_admission.py"],
                   cwd=ROOT, check=True, stdout=subprocess.DEVNULL)


def provider_identity():
    record = admission.APPROVAL
    if not isinstance(record, dict):
        raise PermissionError("provider execution requires separate admission")
    revision = record.get("revision")
    project = record.get("project")
    require(isinstance(revision, str) and re.fullmatch("[0-9a-f]{40}", revision), "revision")
    require(isinstance(project, str) and re.fullmatch("[a-z][a-z0-9-]{4,28}[a-z0-9]", project), "project")
    expected = dict(revision=revision, project=project, manifest=PIN, model=MODEL,
                    cases=CASES, operation="countTokens", allowance="development-v1")
    require(record == expected, "count scope")
    reviewed_source(revision)
    return dict(expected, mode="provider")


def live():
    identity = provider_identity()
    require(RUN.is_absolute() and KEY_ROOT.is_absolute(), "Windows checkout required")
    require(not RUN.exists(), "allowance already reserved")
    requests = prepare()
    try:
        key = gemini_api.load_key(file_root=KEY_ROOT)
    except Exception:
        raise ValueError("credential unavailable") from None
    require(isinstance(key, str) and key and key.isascii() and key.isprintable(), "credential unavailable")
    return _run(RUN, http.client.HTTPSConnection, key, identity, requests)


def verify_provider():
    return _verify(RUN, provider_identity())


if __name__ == "__main__":
    from argparse import ArgumentParser
    from unittest.mock import Mock

    parser = ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--count-development", action="store_true")
    group.add_argument("--verify-development", action="store_true")
    args = parser.parse_args()
    if args.count_development or args.verify_development:
        print(json.dumps(live() if args.count_development else verify_provider(), indent=2))
        raise SystemExit(0)
    connection = Mock(spec=http.client.HTTPSConnection)
    response = connection.getresponse.return_value
    response.status = 200
    response.read.return_value = encode(dict(totalTokens=INPUT))
    with TemporaryDirectory() as root:
        print(json.dumps(run_mock(Path(root) / "counts", Mock(return_value=connection)), indent=2))
