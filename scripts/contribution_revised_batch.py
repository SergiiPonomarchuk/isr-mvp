"""Offline preparation for the second development job. No live entry point."""
import contribution_first_batch as first
import contribution_prompt_v2 as prompt
from contribution_first_batch import batch, counts
from contribution_trial import TASKS, digest, encode, parse, require
from contribution_trial_sim import Simulation
from verify_first_batch import verify_prepared

MANIFEST = "a5533a3329697836d06b30d4706757b829bb35be5e22b30f968f8e7a16f6f658"
RECEIPTS = "15abddd664f16c07d2f474d64ece18b1fea1e30abb3a3a8f2cf22f7b51f659d5"
JOB = "4ab51911eddee9ec57068e6ba9a5a9190acf83f9c3c880eb6ce2bfd7957d2f68"


def pinned(name, expected):
    raw = (TASKS / name).read_bytes().replace(b"\r\n", b"\n")
    require(digest(raw) == expected, "file pin")
    return parse(raw)


def pin():
    return dict(first.pin("mock", "offline-v2"), job=JOB, receipts=RECEIPTS, manifest=MANIFEST)


def prepare():
    manifest = pinned("Contribution-batch-manifest-v2.json", MANIFEST)
    require(prompt.build() == manifest, "source drift")
    evidence = pinned("Contribution-development-counts-v2.json", RECEIPTS)
    identity = evidence["identity"]
    require(identity["project"] == first.PROJECT and identity["model"] == batch.MODEL and
            identity["manifest"] == MANIFEST and identity["cases"] == counts.CASES and
            identity["allowance"] == "development-v2" and identity["mode"] == "provider" and
            identity["operation"] == "countTokens", "count scope")
    sim = Simulation(TASKS)
    revised = prompt.RevisedRequests(sim.requests)
    job = batch.batch(revised, "D")
    body = encode(job)
    require(len(body) == 103464 and digest(body) == JOB, "job drift")
    rows = job["batch"]["inputConfig"]["requests"]["requests"]
    totals = {}
    for case, row, receipt, checksum in zip(counts.CASES, rows, evidence["receipts"],
                                            evidence["receipt_sha256"], strict=True):
        key = row["metadata"]["key"]
        request = row["request"]
        total = counts.checked(receipt["total"])
        require(revised.keys[key] == case and digest(encode(receipt)) == checksum and
                receipt == dict(case=case, request_sha256=digest(encode(request)),
                                count_sha256=digest(encode(counts.count_body(request))),
                                model=batch.MODEL, manifest=MANIFEST, total=total), "receipt drift")
        totals[key] = total
    require(len(totals) == 6 and sum(totals.values()) == evidence["total"] == 23747, "counts")
    require(batch.JOB == 15750000 and batch.OUTPUT == 1500, "reservation")
    sim.keys, sim.requests = revised.keys, revised.requests
    return sim, body, totals


class Runner(first.Runner):
    def _prepare(self):
        require(self.identity == pin(), "offline revision only")
        return prepare()


def verify(root):
    return verify_prepared(root, pin(), prepare())
