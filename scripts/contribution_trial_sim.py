"""Exercise the offline worksheet and durable mock-only job sequence."""
from pathlib import Path
from tempfile import TemporaryDirectory

from contribution_trial import admit, compare, digest, encode, mock, parse, render, require


def write(path, record):
    import os
    with path.open("xb") as f:
        f.write(encode(record))
        f.flush()
        os.fsync(f.fileno())


class Simulation:
    def __init__(self, directory):
        self.root = Path(directory)
        self.cases, self.refs, rubric, self.labels = admit()
        self.requests = {c["case_id"]: render(c, rubric, self.labels) for c in self.cases}
        self.keys = {digest(b"mock-only/" + raw): cid for cid, raw in self.requests.items()}
        require(len(self.keys) == 12, "key collision")
        self.lock = dict(mode="mock", inputs=list(self.keys), evaluator=digest(
            Path(__file__).with_name("contribution_trial.py").read_bytes().replace(b"\r\n", b"\n")))

    def path(self, stage, suffix):
        require(stage in ("D", "D2", "H"), "stage")
        return self.root / (stage + "." + suffix)

    def keys_for(self, stage):
        return [key for key, cid in self.keys.items() if cid.startswith(stage[0])]

    def reserve(self, stage, ceiling=50000):
        # Integer microdollars. A partial record or an abandoned job stays spent.
        path = self.path(stage, "reserved")
        used = len(list(self.root.glob("*.reserved")))
        require((used+1)*15750 <= min(50000, ceiling), "budget")
        if stage == "D2":
            previous = self.read("D")
            require(not previous["technical"] and previous["failures"] and
                    not (self.root / "freeze").exists(), "revision")
        if stage == "H":
            require((self.root / "freeze").exists() and
                    parse((self.root / "freeze").read_bytes()) == self.lock, "freeze")
        write(path, self.lock)

    def read(self, stage):
        report = parse(self.path(stage, "report").read_bytes())
        require(report["lock"] == self.lock, "lock")
        return report

    def freeze(self, *, simulated_review=False):
        last = "D2" if self.path("D2", "reserved").exists() else "D"
        require(simulated_review and not self.read(last)["failures"], "review")
        write(self.root / "freeze", self.lock)

    def finish(self, stage, pairs):
        require(parse(self.path(stage, "reserved").read_bytes()) == self.lock, "reservation")
        write(self.path(stage, "first"), pairs)
        keys = self.keys_for(stage)
        require(all(k in keys for k, _ in pairs), "foreign key")
        rows = []
        technical = False
        for key in keys:
            cid = self.keys[key]
            i = list(self.requests).index(cid)
            replies = [raw for k, raw in pairs if k == key]
            try:
                require(len(replies) == 1, "duplicate" if replies else "missing")
                issues = compare(replies[0], self.cases[i], self.refs[i], self.labels)
            except (ValueError, TypeError, RecursionError) as exc:
                issues = ["invalid: " + str(exc)[:80]]
                technical = True
            rows.append(dict(case=cid, issues=issues, review="unreviewed"))
        expected = [r for r in self.refs if r["case_id"].startswith(stage[0])]
        counts = {label: dict(errors=sum(label in row["issues"] for row in rows),
                              eligible=sum(r["status"] == status for r in expected))
                  for label, status in (("false_ready", "needs_evidence"), ("false_pending", "draft"))}
        result = dict(lock=self.lock, rows=rows, technical=technical, status_errors=counts,
                      failures=sum(bool(row["issues"]) for row in rows))
        write(self.path(stage, "report"), result)
        return result

    def controls(self, stage):
        return [(k, encode(mock(self.refs[list(self.requests).index(self.keys[k])])).decode())
                for k in self.keys_for(stage)]


def sheet():
    lines = ["# Offline simulation В· constructed answers only", "",
             "No model responses or human decisions. Each mock copies the reference answer. "
             "The checks below test plumbing only. Bytes are UTF-8, not provider token counts.", "",
             "Review each first worksheet against the [evidence and expectations](Contribution-assessment-benchmark-fixtures/REVIEW.md). "
             "Record citation support, estimate and Result basis, missing facts, question quality, "
             "effect population and time window, disagreements and disposition separately.", "",
             "| Case | Request bytes | SHA-256 | Mechanical differences | Human review |",
             "|---|---:|---|---|---|"]
    with TemporaryDirectory() as tmp:
        sim = Simulation(tmp)
        for stage in ("D", "H"):
            if stage == "H":
                sim.freeze(simulated_review=True)
            sim.reserve(stage)
            report = sim.finish(stage, sim.controls(stage))
            for row in report["rows"]:
                raw = sim.requests[row["case"]]
                lines.append(f"| {row['case']} | {len(raw)} | {digest(raw)} | {len(row['issues'])} | Pending |")
            lines.append(f"| **{stage}** | | | **{report['failures']}/6 cases differ** | |")
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    print(sheet(), end="")
