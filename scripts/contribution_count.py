"""Count the six pinned development requests. The CLI runs an offline rehearsal."""
import http.client
import json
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
    requests = prepare()
    directory = Path(directory)
    directory.mkdir(exist_ok=False)
    write(directory / "identity", dict(mode="mock", manifest=PIN, cases=CASES))
    for binding, body in requests:
        case = binding["case"]
        write(directory / (case + ".reserved"), binding)
        try:
            connection = connection_factory(HOST, timeout=30)
            total = exchange(connection, body, "offline-placeholder")
        except Exception:
            write(directory / (case + ".failed"), dict(binding, status="stopped"))
            raise ValueError("count stopped at " + case) from None
        write(directory / (case + ".receipt"), dict(binding, total=total))
    hashes = [digest((directory / (case + ".receipt")).read_bytes()) for case in CASES]
    write(directory / "complete", hashes)
    return verify(directory)


def verify(directory):
    directory = Path(directory)
    identity = parse((directory / "identity").read_bytes())
    require(identity == dict(mode="mock", manifest=PIN, cases=CASES), "run identity")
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
    return dict(mode="mock", model=MODEL, totals=totals, provider_requests=0)


def live():
    # A subsequent admission must bind the reviewed runner, project, and one durable
    # allowance before connecting http.client.HTTPSConnection or loading a key.
    raise PermissionError("provider execution requires separate admission")


if __name__ == "__main__":
    from argparse import ArgumentParser
    from unittest.mock import Mock

    ArgumentParser(description=__doc__).parse_args()
    connection = Mock(spec=http.client.HTTPSConnection)
    response = connection.getresponse.return_value
    response.status = 200
    response.read.return_value = encode(dict(totalTokens=INPUT))
    with TemporaryDirectory() as root:
        print(json.dumps(run_mock(Path(root) / "counts", Mock(return_value=connection)), indent=2))
