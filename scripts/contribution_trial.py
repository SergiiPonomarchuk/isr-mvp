"""Local simulation only. No SDK, network, publication or assessment authority."""
import hashlib
import json
import re
from pathlib import Path

from contribution_source import hash_value
from contribution_trial_request import SCHEMA, UNITS, encode, render

ROOT = Path(__file__).resolve().parents[1]
TASKS = ROOT / "specs/tasks"
BASE = TASKS / "Contribution-assessment-benchmark-fixtures"
PIN = "cf4986ae0270c0f9cbd24cc4421be67364d4d6914f4f22d64ce6d78a03473563"
TAX = "a8a31a882fa6e9877dc77b1360db35ca039d5744e8c1c67346e78fb17446455b"


def require(ok, code):
    if not ok:
        raise ValueError(code)


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def unique(pairs):
    require(len(dict(pairs)) == len(pairs), "duplicate")
    return dict(pairs)


def parse(raw):
    return json.loads(raw, object_pairs_hook=unique, parse_constant=lambda _: require(False, "number"))


def admit():
    approval = parse((BASE / "approval.json").read_bytes())
    require(hash_value(approval) == PIN, "approval")
    data = []
    for name, path in (("inputs", BASE / "inputs.json"), ("review", BASE / "review.json"),
                       ("rubric", TASKS / "Contribution-assessment-fixtures/rubric.json")):
        doc = parse(path.read_bytes())
        require(hash_value(doc) == approval[name + "_hash"], name)
        data.append(doc)
    src, ref, rubric = data
    text = (ROOT / "docs/ISR-Values-Taxonomy-v1.md").read_text(encoding="utf8")
    require(digest(text.encode()) == TAX, "taxonomy")
    labels = re.findall(r"^ *- (\d+\.\d+\.\d+\.[a-z]): *(.+)$", text, re.M)
    ids = sum(rubric["item_ids"], [])
    require(len(ids) == 145 and [k for k, _ in labels] == ids, "labels")
    cases = src["cases"]
    require([c["case_id"] for c in cases] == approval["approved_case_ids"] ==
            [c["case_id"] for c in ref["cases"]] and
            [c["split"] for c in cases] == ["development"]*6 + ["evaluation"]*6, "split")
    return cases, ref["cases"], rubric, dict(labels)


def validate(x, schema):
    kind = schema["type"]
    if isinstance(kind, list):
        if x is None:
            return
        if type(x) is str and "string" in kind and "number" in kind:
            require(re.fullmatch(r"[0-9]{1,8}/60", x), "duration")
            return
        kind = kind[0]
    if kind == "object":
        require(type(x) is dict and x.keys() == schema["properties"].keys(), "fields")
        for k, v in x.items():
            validate(v, schema["properties"][k])
    elif kind == "array":
        require(type(x) is list, "array")
        for v in x:
            validate(v, schema["items"])
    elif kind == "string":
        require(type(x) is str and x.strip(), "text")
    elif kind == "integer":
        require(type(x) is int, "integer")
    else:
        require(type(x) in (int, float) and 0 <= x <= 1.7976931348623157e308, "number")
    require("enum" not in schema or x in schema["enum"], "enum")


def compare(raw, case, ref, labels):
    require(case["case_id"] == ref["case_id"], "identity")
    x = parse(raw)
    validate(x, SCHEMA)
    issues = []
    evidence = {e["evidence_id"] for e in case["evidence"]}

    def check(ok, field):
        if not ok:
            issues.append(field)

    def links(refs, expected, field):
        require(refs and set(refs) <= evidence and len(set(refs)) == len(refs), "citation")
        check(set(refs) == set(expected), field)

    check(x["status"] == ref["status"], "false_ready" if x["status"] == "draft" else "false_pending")
    links(x["outcome_refs"], ref["outcome_refs"], "outcome")
    for key, row in x["operands"].items():
        links(row["evidence_refs"], ref["outcome_refs"] if key == "result" else ["measurements"], key+"_refs")
        value = row["value"]
        if isinstance(value, str):
            value = int(value[:-3]) / 60
        check(value == ref["values"][key], key)
    check([q["key"] for q in x["questions"]] ==
          ([ref["question"]["key"]] if ref["question"] else []), "questions")
    check(bool(x["all_null_reason"]) == bool(ref["all_null_reason"]), "null_effect")
    for effect in x["effects"]:
        require(effect["item"] in labels, "item")
        links(effect["evidence_refs"], ["observation"], "effect_refs")
    def effects(row):
        return sorted((e["item"], e["sign"]) for e in row["effects"])
    check(effects(x) == effects(ref), "effects")
    return issues


def mock(ref):
    # Deliberately constructed from the answer key, never an inference result.
    return dict(status=ref["status"], outcome_refs=ref["outcome_refs"], result_basis=ref["result_basis"],
                operands={k: dict(value=v, unit=UNITS[k], reason="Synthetic control",
                                  evidence_refs=ref["outcome_refs"] if k == "result" else ["measurements"])
                          for k, v in ref["values"].items()},
                questions=[ref["question"]] if ref["question"] else [],
                effects=[dict(item=e["item"], sign=e["sign"], reason=e["reason"],
                              group="See observation", window="See observation", evidence_refs=e["evidence_refs"])
                         for e in ref["effects"]], all_null_reason=ref["all_null_reason"])
