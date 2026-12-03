"""Verify the twelve constructed controls and replay the retained arithmetic pilot."""
import hashlib
import json
import math
import subprocess
import sys
from pathlib import Path

from contribution_offline import compare, evaluate
from contribution_source import check, hash_value

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "specs/tasks/Contribution-assessment-benchmark-fixtures"
EXPECTED = {
    "D1": (1, None, 2), "D2": (.5, None, .5),
    "D3": (1, "time_hours", None), "D4": (1, None, .005),
    "D5": (1, None, .15), "D6": (1, None, .5),
    "H1": (1.5, None, 2.25), "H2": (1, "experience_person", None),
    "H3": (None, "result", None), "H4": (1, None, .01),
    "H5": (0, None, 0), "H6": (1, None, .8333333333333334),
}


def require(value, code):
    if not value:
        raise ValueError(code)


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def replay_pilot():
    path = ROOT / "specs/tasks/Contribution-evidence-20261130-corrected"
    raw = (path / "pilot.json").read_bytes()
    require(hashlib.sha256(raw).hexdigest() == read(path / "summary.json")["pilot_sha256"], "pilot_hash")
    pilot = json.loads(raw)
    require((len(pilot["actions"]), len(pilot["publics"]), len(pilot["members"])) == (120, 3, 24), "pilot_scope")
    errors = [compare(evaluate(public, pilot["actions"], pilot["members"]), pilot["results"][public["public_id"]])
              for public in pilot["publics"]]
    return dict(actions=120, publics=3, readings=360, max_absolute_error=max(errors))


def verify():
    src = read(FIXTURES / "inputs.json")
    expected = read(FIXTURES / "review.json")
    rubric = read(ROOT / "specs/tasks/Contribution-assessment-fixtures/rubric.json")
    raw = subprocess.check_output(["node", str(ROOT / "functions/experiments/contribution-benchmark/run.js")],
                                  cwd=ROOT, encoding="utf8", timeout=30)
    frame = json.loads(raw)
    require(frame["rubric_hash"] == hash_value(rubric), "rubric")
    require(list(EXPECTED) == [row["case_id"] for row in src["cases"]] ==
            [row["case_id"] for row in expected["cases"]] ==
            [row["id"] for row in frame["controls"]], "case_order")
    cases = []
    errors = []
    for input_row, decisions, control in zip(src["cases"], expected["cases"], frame["controls"]):
        cid = input_row["case_id"]
        result, gap, force = EXPECTED[cid]
        require(control["input_hash"] == hash_value(input_row) and
                control["review_hash"] == hash_value(decisions), "fixture_hash:" + cid)
        card = control["card"]
        require(card["binding"]["event_id"] == input_row["event_id"] and
                [e["text"] for e in card["evidence"]] == [e["text"] for e in input_row["evidence"]], "case_evidence")
        require(card["operands"]["result"]["value"] == result and not control["rating"]["failures"], "result:" + cid)
        require(control["before"]["ready"] is False and
                control["rating"]["missing"] == ([gap] if gap else []), "initial_coverage:" + cid)
        require(bool(control.get("approval_refusal")) == bool(gap), "working_gate:" + cid)
        row = dict(case_id=cid, status="needs_evidence" if gap else "draft",
                   missing=[gap] if gap else [], result=result, projections={})
        if gap:
            require(not control["previews"], "pending_projection:" + cid)
        else:
            require(set(control["previews"]) == ({"empty_marks","one_good"} if cid=="H4" else {"empty_marks"}),
                    "preview_count:" + cid)
        for label, preview in control["previews"].items():
            g = preview["generation"]
            audited = check({"bundle": preview["source"], "resolved": preview["resolved"], "public": g["public_input"],
                             "calculation": g["diagnostics"]})
            require(audited["selected"] == 1, "selected:" + cid)
            errors.append(audited["max_absolute_error"])
            action, = g["diagnostics"]["actions"]
            require(math.isclose(action["force"], force, rel_tol=0, abs_tol=1e-12), "force:" + cid)
            weights = g["board"]["weights"]
            members = g["board"]["members"]
            n = len(members)
            r_mean = sum(m["R"] for m in members)/n
            e_mean = sum(m["E"] for m in members)/n
            by_actor = {m["uid"]: m["C"] for m in g["diagnostics"]["members"]}
            c_scale = 1 + sum(abs(c) for c in by_actor.values())/n
            for member in members:
                c = by_actor[member["uid"]]
                isr = weights["w_relevance"]*member["R"]/r_mean + weights["w_expertise"]*member["E"]/e_mean + weights["w_contribution"]*c/c_scale
                errors.extend([abs(member["C"]-c), abs(member["C_norm"]-c/c_scale),
                               abs(member["signed_isr"]-isr), abs(member["voting_weight"]-max(0,isr))])
            row["projections"][label] = {k: action[k] for k in ("force", "alignment", "marks", "contribution")}
        if cid in ("D4","H5"):
            require(row["projections"]["empty_marks"]["contribution"] == 0, "assessed_zero:" + cid)
        if cid == "H4":
            first, marked = [row["projections"][k] for k in ("empty_marks","one_good")]
            require(first["contribution"] == 0 and math.isclose(marked["contribution"], force / 4)
                    and control["previews"]["empty_marks"]["approvals"] == control["previews"]["one_good"]["approvals"],
                    "mark_control")
        if cid == "D6":
            require(row["projections"]["empty_marks"]["contribution"] < 0, "negative_control")
        if cid == "H6":
            domains = control["previews"]["empty_marks"]["resolved"]["actions"][0]["domains"]
            require(domains[0] < 0 < domains[2], "mixed_effects")
        cases.append(row)
    require(max(errors) <= 1e-12, "arithmetic")
    return dict(version="contribution-benchmark-report-1", complete=True, cases=cases, pending=3, draft=9,
                rubric_hash=frame["rubric_hash"], inputs_hash=hash_value(src), review_hash=hash_value(expected),
                projections=sum(len(row["projections"]) for row in cases), max_absolute_error=max(errors),
                retained_pilot=replay_pilot())


if __name__ == "__main__":
    print(json.dumps(verify(), ensure_ascii=True, indent=2))
