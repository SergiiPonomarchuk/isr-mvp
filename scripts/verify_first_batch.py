"""Rebuild the six-row review from sealed evidence without a connection."""
import json
from pathlib import Path

from contribution_first_batch import history, prepare
from contribution_trial import compare, require


def verify(root, identity):
    return verify_prepared(root, identity, prepare())


def verify_prepared(root, identity, prepared):
    sim, _, totals = prepared
    events, _ = history(Path(root), identity)
    require(events, "no reservation")
    last = events[-1]
    state = last["state"] if len(events) % 2 == 0 else "uncertain"
    saved = last.get("rows", [])
    foreign = sum(row.get("key") not in totals for row in saved)
    rows = []
    for index, (key, expected) in enumerate(totals.items()):
        matches = [row for row in saved if row.get("key") == key]
        issues = []
        cost = None
        if len(matches) != 1:
            issues.append("duplicate" if matches else "missing" if state == "finished" else "unresolved")
        else:
            row = matches[0]
            usage = row.get("usage", {})
            prompt = usage.get("promptTokenCount")
            visible = usage.get("candidatesTokenCount")
            thoughts = usage.get("thoughtsTokenCount", 0)
            total = usage.get("totalTokenCount")
            if (all(type(n) is int for n in (prompt, visible, thoughts, total))
                    and prompt == expected and visible > 0 and thoughts >= 0
                    and visible + thoughts <= 1500 and total == prompt + visible + thoughts):
                cost = prompt * 125 + (visible + thoughts) * 750
                if row.get("cost_nanodollars") != cost:
                    issues.append("cost")
            else:
                issues.append("usage")
            if row.get("version") != identity["model"] or row.get("finish") != "STOP" or "error" in row:
                issues.append("provider")
            else:
                try:
                    issues.extend(compare(row["text"], sim.cases[index], sim.refs[index], sim.labels))
                except (ValueError, TypeError, KeyError, RecursionError):
                    issues.append("invalid worksheet")
        rows.append(dict(case=sim.keys[key], issues=issues, cost_nanodollars=cost, review="pending"))
    known = all(r["cost_nanodollars"] is not None for r in rows) and not foreign
    cost = sum(r["cost_nanodollars"] for r in rows) if known else None
    require(cost is None or cost <= identity["reserved_nanodollars"], "cost exceeds reservation")
    return dict(mode=identity["mode"], state=state, foreign=foreign, rows=rows,
                cost_nanodollars=cost, reserved_nanodollars=identity["reserved_nanodollars"],
                clean=sum(not row["issues"] for row in rows),
                false_ready=sum("false_ready" in row["issues"] for row in rows),
                pending_expected=1, false_pending=sum("false_pending" in row["issues"] for row in rows),
                draft_expected=5, technical_failure=bool(foreign or state != "finished" or any(
                    set(row["issues"]) & {"duplicate", "missing", "usage", "cost", "provider", "invalid worksheet"}
                    for row in rows)))


if __name__ == "__main__":
    import argparse
    from contribution_first_batch import pin

    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    print(json.dumps(verify(args.directory, pin("mock", "offline-v1")), indent=2))
