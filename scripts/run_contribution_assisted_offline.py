"""Fixed synthetic replay. No provider transport, publication or real review authority."""
import json
from pathlib import Path
import subprocess

import contribution_assisted_offline as A
from contribution_trial import ROOT, TASKS, admit, digest, parse, require
from contribution_trial_request import encode

FIX = TASKS / "Contribution-assisted-offline-fixtures"
FROZEN = ("cases.json", "historical-annotations.json", "manual.json", "mocks.json", "mock-reviews.json")
RULES = ("Contribution-taxonomy-selection-rules.md", "Contribution-effect-criteria.md")
# Keep policy text general. Worked scores, reference outcomes and answer files
# are excluded even when the published rubric contains examples.
RULE_SUMMARY = {
    "selection": "Select the most directly evidenced item from all 145. Separate the actor and independently evidenced changes. Compare plausible neighboring items. Keep receiving public preferences out of selection.",
    "safety": "Use general bodily-harm prevention for observed safety changes. A child-centered safety item needs evidence that child safety governed the decision and the criterion was put into practice.",
    "access": "Distinguish interface operability, connectivity, ordinary accessible provision and individually arranged accommodation.",
    "inclusion": "Distinguish a change to eligibility or allocation from observed social welcome.",
    "pending": "Ask for missing attribution, outcome or scope evidence. If credible items remain ambiguous, give the candidates and an exact question rather than selecting by expected ranking.",
}
PIN = "90345fac413e83963fc03ac3ce821042b3fdfee1ee727bc690648695addad804"

D_IDS = tuple("D" + str(n) for n in range(1, 7))
S_IDS = tuple("S" + str(n) for n in range(1, 9))


def file_digest(path):
    # Normalize checkout line endings without reparsing JSON.
    return digest(path.read_text(encoding="utf8").encode("utf8"))


def hashed(value):
    return digest(encode(value))


def load(path):
    return parse(path.read_bytes())


def historical(case, annotation, approval_hash):
    evidence = []
    observation = "observation"
    for row in case["evidence"]:
        tag = row["evidence_id"]
        record = dict(id=tag, actor=case["actor_uid"], group=annotation["group"],
                      period=annotation["period"], known_at=row["known_at"], text=row["text"])
        if tag == "literal":
            record["kind"] = "reported"
        elif tag == observation:
            record.update(kind="observation", outcome=dict(zip(annotation["units"], annotation["observed"], strict=True)))
            if annotation["non_engagement"]:
                record["non_engagement"] = True
        elif tag == "measurements":
            record["kind"] = "reviewed_estimate" if annotation["estimated"] else "measurement"
            if annotation["estimated"]:
                record["text"] += (" The observer estimate was accepted in historical benchmark review "
                                   + approval_hash + ".")
            raw = row["measurements"]
            record["measurements"] = {
                key: dict(value=raw[source], unit="minutes" if key == "time_hours" else A.UNITS[key])
                for key, source in zip(A.OPERANDS[:-1], ("duration_minutes", "typical_practice_hours",
                                                       "performer_practice_hours", "minimum_practice_hours"), strict=True)
            }
        else:
            raise ValueError("historical_source_shape")
        evidence.append(record)
    return dict(case_id=case["case_id"], event_id=case["event_id"], issue_id=case["issue_id"],
                actor=case["actor_uid"], kind=case["kind"], occurred_at=case["occurred_at"], closed=True,
                target=dict(text=case["intended_outcome"], units=annotation["units"]), evidence=evidence)


def packet():
    # Existing loader checks the original approval, inputs, rubric and taxonomy pins.
    # This stage passes only D sources onward. No H request or worksheet is constructed.
    historical_cases, _, rubric, labels = admit()
    annotation = load(FIX / "historical-annotations.json")
    from contribution_trial import PIN as benchmark_pin
    cases = [historical(x, annotation[x["case_id"]], benchmark_pin) for x in historical_cases[:6]]
    cases.extend(load(FIX / "cases.json")["cases"])
    require(tuple(c["case_id"] for c in cases) == D_IDS + S_IDS, "case_universe")
    sources = {name:file_digest(TASKS / name) for name in RULES}
    rubric_hash = hashed(dict(base=rubric, sources=sources, summary=RULE_SUMMARY, labels=labels))
    return cases, labels, RULE_SUMMARY, rubric_hash


def draft_inputs(cases, labels, rules, rubric_hash):
    # The renderer is called with case evidence only. Mocks are loaded by the runner afterward.
    return {case["case_id"]: A.render(case, labels, rules, rubric_hash) for case in cases}


def mock_raw(mock, request):
    return encode(dict(request_hash=parse(request)["request_hash"], **mock))


def pinned_manifest():
    manifest = load(FIX / "manifest.json")
    require(hashed(manifest) == PIN, "offline_manifest_pin")
    return manifest


def project(case, labels, rules, rubric_hash, raw, supplied):
    """Fixture-only projection. Authority comes from a pinned file, outside the caller."""
    manifest = pinned_manifest()
    review_path = FIX / "mock-reviews.json"
    review_text = review_path.read_text(encoding="utf8")
    require(digest(review_text.encode()) == manifest["files"]["mock-reviews.json"], "fixture_pin")
    registry = parse(review_text)
    trusted = registry["positive"].get(case["case_id"], registry["negative"].get(case["case_id"]))
    require(type(supplied) is dict and trusted is not None and hashed(supplied) == hashed(trusted),
            "review_authority")
    A.exact(supplied, ("reviewer", "case_id", "worksheet_hash", "ratings", "non_engagement"), "review_fields")
    require(supplied["reviewer"] == "constructed_offline_reviewer" and supplied["case_id"] == case["case_id"],
            "review_authority")
    sheet = A.worksheet(case, labels, rules, rubric_hash, raw)
    require(supplied["worksheet_hash"] == hashed(sheet), "review_changed")
    require(sheet["status"] == "draft", "review_pending")
    released = sheet["response"]
    ratings = supplied["ratings"]
    require(type(ratings) is dict and ratings.keys() == {x["id"] for x in released["effects"]},
            "review_coverage")
    require(type(supplied["non_engagement"]) is bool and supplied["non_engagement"] ==
            (not released["effects"] and released["non_engagement"] is not None), "review_non_engagement")
    ordered = [[it for it in labels if it.startswith(str(i) + ".")] for i in range(1, 11)]
    groups = [[None] * len(items) for items in ordered]
    domains = [None] * len(ordered)
    for effect in released["effects"]:
        review = ratings[effect["id"]]
        A.exact(review, ("item", "score"), "review_fields")
        item, score = review["item"], review["score"]
        require(item in effect["candidates"] and type(score) is int and
                effect["direction"] * score > 0 and abs(score) <= 100, "review_rating")
        if case["case_id"] in S_IDS:
            require(abs(score) in (20, 40, 60, 80, 100), "review_anchor")
        domain = int(item.split(".")[0]) - 1
        slot = ordered[domain].index(item)
        require(groups[domain][slot] is None, "review_duplicate")
        groups[domain][slot] = score
        domains[domain] = score
    return dict(action_id=case["event_id"], actor_uid=case["actor"], issue_id=case["issue_id"],
                kind=case["kind"], occurred_at=case["occurred_at"], closed=True,
                domains=domains, items=groups, historical_snapshot=None,
                marks=dict(member_ids=[], entries=[]),
                **{key: x["value"] for key, x in sheet["operands"].items()})


def calculate(actions, labels):
    widths = [sum(k.startswith(str(d) + ".") for k in labels) for d in range(1, 11)]
    public = dict(version="value-context-1", calculation_version="contribution-items-145-v2",
                  public_id="synthetic-neutral", domains=[75] * 10, preferences=[None] * 36,
                  items=[[75] * n for n in widths],
                  shifts={k:[None] * 10 for k in ("work", "family", "private", "crisis")},
                  activation=dict(cr=[None] * 36, cs=dict(work=None, family=None, private=None, crisis=None)))
    js = """const C = require('./functions/contribution-offline');
const {publicInput, actions} = JSON.parse(require('fs').readFileSync(0,'utf8'));
const pub = C.preparePublic(publicInput);
process.stdout.write(JSON.stringify(actions.map(x => C.scoreAction(pub,x))));"""
    run = subprocess.run(["node", "-e", js], input=encode(dict(publicInput=public, actions=actions)),
                         stdout=subprocess.PIPE, check=True, cwd=ROOT)
    return parse(run.stdout)


def run():
    from contribution_assisted_checks import check_controls, compare_manual
    manifest = pinned_manifest()
    require(manifest["files"] == {name:file_digest(FIX / name) for name in FROZEN}, "fixture_pin")
    require(manifest["renderer"] == file_digest(Path(A.__file__)), "renderer_pin")
    cases, labels, rules, rubric_hash = packet()
    require(manifest["rubric_hash"] == rubric_hash, "rubric_pin")
    by_id = {x["case_id"]: x for x in cases}
    requests = draft_inputs(cases, labels, rules, rubric_hash)
    require(manifest["requests"] == {k:digest(v) for k,v in requests.items()}, "request_pin")
    mocks = load(FIX / "mocks.json")["mocks"]
    registry = load(FIX / "mock-reviews.json")
    reviews = registry["positive"]
    manual = load(FIX / "manual.json")
    require(set(reviews) == set(manual["ratings"]), "review_universe")
    raw = {k:mock_raw(mocks[k], req) for k,req in requests.items()}
    sheets = {k:A.worksheet(by_id[k], labels, rules, rubric_hash, data) for k,data in raw.items()}
    actions = {}
    for k, receipt in reviews.items():
        require(receipt["ratings"] == manual["ratings"][k], "manual_review_mismatch")
        actions[k] = project(by_id[k], labels, rules, rubric_hash, raw[k], receipt)
    report = compare_manual(by_id, sheets, manual, actions, calculate(list(actions.values()), labels))
    report["controls"] = check_controls(by_id, labels, rules, rubric_hash, raw, sheets, registry, project)
    report.update(provider_requests=0, provider_tokens=0, provider_usd=0)
    require(not any(report[k] for k in ("false_ready","false_pending","wrong_operands","wrong_effects",
                                       "missed_flags","excess_flags","calculator_mismatches")), "offline_gate")
    return report


if __name__ == "__main__":
    print(json.dumps(run(), indent=2, ensure_ascii=False))
