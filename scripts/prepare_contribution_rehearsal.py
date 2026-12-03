"""Create the disposable admission from current GitHub CI and the exact local sources."""
import json
import os
import subprocess
import sys
from pathlib import Path

from run_contribution_rehearsal import EXPERIMENT, PROJECT, ROOT, SESSION, git, sha, write


def prepare(receipt_file, output):
    receipt = json.loads(receipt_file.read_bytes())
    commit = git("rev-parse", "HEAD")
    checks = receipt["statusCheckRollup"]
    if receipt["headRefOid"] != commit or len(checks) != 4 or sorted(row["name"] for row in checks) != [
            "node", "node", "python", "python"] or any(
            row["status"] != "COMPLETED" or row["conclusion"] != "SUCCESS" for row in checks):
        raise RuntimeError("current_ci_required")
    if git("status", "--porcelain", "--untracked-files=no"):
        raise RuntimeError("dirty_code")
    inventory = json.loads(subprocess.check_output(["node", str(EXPERIMENT / "preflight.js")], cwd=ROOT, timeout=60))
    env = dict(os.environ, NODE_PATH="C:/isr-mvp/functions/node_modules")
    installed = json.loads(subprocess.check_output(["node", "-e",
        "console.log(JSON.stringify(require('./functions/experiments/contribution-pending-review/guard').runtime()))"],
        cwd=ROOT, env=env, timeout=15))
    cli = Path(os.environ["APPDATA"]) / "npm/node_modules/firebase-tools/lib/bin/firebase.js"
    jar = Path.home() / ".cache/firebase/emulators/cloud-firestore-emulator-v1.19.8.jar"
    files = git("ls-files", "--", "functions/experiments/contribution-rehearsal",
                "functions/experiments/contribution-correction", "functions/experiments/contribution-review-queue",
                "functions/experiments/contribution-source", "functions/experiments/contribution-voting",
                "functions/experiments/contribution-pending-review/guard.js", "functions/contribution-*.js",
                "scripts/run_contribution_rehearsal.py", "scripts/prepare_contribution_rehearsal.py",
                "scripts/verify_contribution_rehearsal.py", "scripts/contribution_source.py",
                "scripts/contribution_offline.py", "scripts/contribution_session_control.py",
                "prototype/index.html", "prototype/styles.css", "prototype/isr-logo.png",
                "prototype/js/main.js", "prototype/js/relevance.js", "prototype/js/values.js",
                "prototype/js/options.js", "prototype/js/modals.js", "prototype/js/isr.js",
                "prototype/js/esc-order.js", "prototype/js/lifecycle.js", "prototype/js/correction-review-fixture.js",
                "specs/tasks/Contribution-assessment-fixtures/rubric.json",
                "specs/tasks/Contribution-evidence-20261130-corrected/pilot.json").splitlines()
    pins = {name: sha(ROOT / name) for name in files}
    write(output, {"version": 1, "session_id": SESSION, "project": PROJECT, "commit": commit,
                   "checks": len(checks), "inventory": inventory, "pins": pins, "installed_sdk": installed,
                   "launcher_sha256": sha(cli), "jar_sha256": sha(jar)})
    return {"commit": commit, "pins": len(pins), "inventory": inventory}


if __name__ == "__main__":
    print(json.dumps(prepare(Path(sys.argv[1]), Path(sys.argv[2]))))