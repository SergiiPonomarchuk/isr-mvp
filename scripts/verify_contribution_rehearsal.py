"""Verify the stored rehearsal journal and scoring independently."""
import json
import sys
from pathlib import Path

from contribution_source import check, hash_value

PREFIX = "projects/demo-contribution-correction-review/databases/(default)/documents/"
ROOT = "contribution_correction_trials/correction_review_ui_20261203_02/"
INSTANCES = ("automated_main", "automated_race", "human_main")
FINAL = (20, 15, 20)


def require(value, code):
    if not value:
        raise ValueError(code)


def ledger(path, wanted, line_cap=65536):
    if wanted is None:
        # The automatic snapshot predates any human API calls.
        return []
    previous = None
    entries = []
    if path.is_file():
        with path.open("rb") as stream:
            for line in stream:
                require(len(line) <= line_cap, "journal_line")
                entry = json.loads(line)
                digest = entry.pop("digest")
                require(entry["predecessor"] == previous and digest == hash_value(entry), "journal_link")
                entries.append(entry)
                previous = digest
                if previous == wanted:
                    break
    require(previous == wanted, "journal_head")
    return entries


def verify_resources(frame, directory):
    totals = dict.fromkeys(("reads", "writes", "bytes", "commits"), 0)
    paths = set()
    cases = {row["id"]: dict.fromkeys(totals, 0) for row in frame["rpc"]["cases"]}
    for entry in ledger(directory / "rpc-journal.jsonl", frame["rpc"]["rpc_head"]):
        require(entry["case_id"] in cases, "ledger_case")
        for key in totals:
            charge = entry[key]
            require(isinstance(charge, int) and charge >= 0, "ledger_number")
            totals[key] += charge
            cases[entry["case_id"]][key] += charge
        for name in entry["paths"]:
            require(name.startswith(PREFIX + ROOT), "ledger_namespace")
            collection, identifier = name.removeprefix(PREFIX + ROOT).split("/")
            require(collection in ("controls", "steps", "receipts") and identifier, "ledger_collection")
            paths.add(name)
        require(entry["writes"] <= 16 and entry["bytes"] <= 16384, "request_bounds")
    require(totals == frame["rpc"]["total"] and len(paths) == frame["rpc"]["paths"], "rpc_totals")
    require(len(paths) <= 1536 and all(totals[key] <= maximum for key, maximum in
            zip(totals, (8192, 2048, 8 * 1024 ** 2, 768))), "rpc_budget")
    for row in frame["rpc"]["cases"]:
        counts = cases[row["id"]]
        require(all(counts[key] == row[key] for key in totals), "case_totals")
        if row["id"] != "human":
            require(all(counts[key] <= maximum for key, maximum in
                        zip(counts, (1024, 256, 512 * 1024, 96))), "case_budget")
    api = frame["api"]
    events = ledger(directory / "api-journal.jsonl", api["api_head"])
    require(len(events) == api["calls"] and api["calls"] <= 1536 and api["mutations"] <= 128, "api_totals")
    if events:
        require(events[-1]["mutations"] == api["mutations"], "api_mutations")
    return totals


def verify(file, inventory, final):
    frame = json.loads(file.read_text(encoding="utf8"))
    totals = verify_resources(frame, file.parent)
    rows = frame["instances"]
    require(tuple(row["instance"] for row in rows) == INSTANCES, "instances")
    errors = []
    for row, expected in zip(rows, FINAL if final else (20, 15, 0)):
        require(row["sequence"] == expected and len(row["committed"]) == expected, "sequence")
        require(row["initial"] == inventory["fixture_hashes"][row["instance"]], "fixture_pin")
        require(hash_value(row["earlier"]) == inventory["earlier_hash"], "frozen_earlier")
        require(row["earlier"]["outcome"]["winner"] == 0, "frozen_winner")
        earliest = None
        head = row["initial"]
        for seq, record in enumerate(row["committed"], 1):
            step, receipt = record["step"], record["receipt"]
            native = (step["time"]["seconds"], step["time"]["nanoseconds"])
            request_time = (step["request_time"]["seconds"], step["request_time"]["nanoseconds"])
            require(step["time"] == receipt["time"] and step["request_time"] == receipt["request_time"] and
                    request_time <= native and (earliest is None or earliest < native), "native_order")
            earliest = native
            data = step["value"]
            req = data["request"]
            require(req["instance_id"] == row["instance"] and req["journal_head"] == head and
                    data["predecessor"] == head and data["sequence"] == seq, "step_chain")
            head = hash_value(data)
            require(receipt["value"] == {
                "version": data["version"], "request_hash": hash_value(req), "actor_uid": req["actor_uid"],
                "instance_id": row["instance"], "result_hash": data["result_hash"], "journal_head": head,
                "operation_id": req["operation_id"],
            }, "receipt_hash")
        require(head == row["head"], "control_head")
        if expected:
            require(row["control"]["time"] == row["committed"][-1]["step"]["time"] and
                    row["control"]["value"]["journal_head"] == head, "native_control")
            require(row["view"]["refused"]["initial"]["message"] == "queue_incomplete" and
                    row["view"]["refused"]["held"]["message"] == "queue_assessment_on_hold", "coverage_refusal")
        for name, preview in row["previews"].items():
            generation = preview["generation"]
            result = check({"bundle": preview["source"], "resolved": preview["resolved"],
                            "actor_ids": preview["resolved"]["actor_ids"], "public": generation["public_input"],
                            "calculation": generation["diagnostics"]})
            errors.append(result["max_absolute_error"])
            board = generation["board"]["members"]
            target = generation["input"]["members"]
            c_by_actor = dict(zip(("10", "100", "101", "102"),
                               (0.5 if name == "corrected" else 1, .075, .00125 if name == "independent" else 0, 0)))
            mean_c = 1 + sum(abs(c_by_actor[m["uid"]]) for m in target) / len(target)
            mean_r = sum(m["R"] for m in target) / len(target)
            mean_e = sum(m["E"] for m in target) / len(target)
            for m, b in zip(target, board):
                c = c_by_actor[m["uid"]]
                signed = .7 * m["R"] / mean_r + .1 * m["E"] / mean_e + .2 * c / mean_c
                errors.extend([abs(b["C"] - c), abs(b["C_norm"] - c / mean_c), abs(b["signed_isr"] - signed),
                               abs(b["voting_weight"] - max(0, signed))])
            if name == "corrected":
                require(generation["generation_hash"] == inventory["corrected_hash"], "corrected_generation")
    require(errors and max(errors) <= 1e-12, "arithmetic")
    return {"complete": True, "instances": [row["sequence"] for row in rows],
            "max_absolute_error": max(errors), "totals": totals, "paths": frame["rpc"]["paths"]}


if __name__ == "__main__":
    file = Path(sys.argv[1])
    print(json.dumps(verify(file, json.loads((file.parent / "inventory.json").read_text(encoding="utf8")),
                            file.name == "final-readback.json")))