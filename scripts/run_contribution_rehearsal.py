"""Supervise the one-use, source-pinned Contribution emulator rehearsal."""
import contextlib
import hashlib
import json
import os
import queue
import secrets
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

from audit_capacity_phase_a import child_memory, free_memory
from contribution_session_control import SessionControl

ROOT = Path(__file__).resolve().parents[1]
EXPERIMENT = ROOT / "functions/experiments/contribution-rehearsal"
SESSION = "correction_review_ui_20261203_01"
PROJECT = "demo-contribution-correction-review"
PORTS = (8080, 44914, 45914, 9174, 5860, 5862)
ENTRY = "http://127.0.0.1:5860/main.html?emulator=1&correction_review_fixture=1"
FLAGS = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
MIB = 1024 ** 2
GIB = 1024 ** 3


def require(ok, code):
    if not ok:
        raise RuntimeError(code)


def open_port(port):
    with socket.socket() as probe:
        probe.settimeout(.2)
        return probe.connect_ex(("127.0.0.1", port)) == 0


def write(file, value):
    with file.open("wb") as stream:
        stream.write((json.dumps(value, ensure_ascii=True) + "\n").encode("utf8"))
        stream.flush()
        os.fsync(stream.fileno())


def owned_stop(process):
    if process is None or process.poll() is not None:
        return
    if os.name == "nt":
        subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"],
                       capture_output=True, timeout=15, creationflags=FLAGS)
    else:
        process.terminate()
    try:
        process.wait(timeout=8)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait(timeout=5)


def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True, encoding="utf8", creationflags=FLAGS).strip()


def host_preflight():
    require(not any(map(open_port, PORTS)), "port_collision")
    require(free_memory() >= 2 * GIB, "startup_memory_prerequisite")
    require(shutil.disk_usage(ROOT).free >= 4 * GIB and shutil.disk_usage("C:/").free >= GIB, "disk_prerequisite")
    cli = Path(os.environ["APPDATA"]) / "npm/node_modules/firebase-tools/lib/bin/firebase.js"
    jar = Path.home() / ".cache/firebase/emulators/cloud-firestore-emulator-v1.19.8.jar"
    require(cli.is_file() and jar.is_file(), "installed_runtime_missing")
    return cli, jar


def admission(file):
    plan = json.loads(file.read_bytes())
    require(plan["session_id"] == SESSION and plan["project"] == PROJECT and
            plan["commit"] == git("rev-parse", "HEAD") and plan["checks"] == 4, "admission_commit")
    require(not git("status", "--porcelain", "--untracked-files=no"), "dirty_source")
    require(isinstance(plan["pins"], dict) and len(plan["pins"]) >= 20, "pin_inventory")
    for name, checksum in plan["pins"].items():
        target = (ROOT / name).resolve()
        require(target.is_relative_to(ROOT) and sha(target) == checksum, "source_pin_changed")
    return plan


def smoke():
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(ENTRY, timeout=4) as response:
        page = response.read(512 * 1024)
        require(b'js/correction-review-fixture.js' in page and b'firebase-config.js' not in page and
                "connect-src http://127.0.0.1:5862" in response.headers.get("Content-Security-Policy", ""),
                "served_bootstrap")
    for suffix in ("/main.html", "/firebase-config.js"):
        try:
            opener.open("http://127.0.0.1:5860" + suffix, timeout=4).close()
        except urllib.error.HTTPError as error:
            require(error.code == 404, "asset_refusal")
        else:
            raise RuntimeError("unsafe_asset")


def supervise(plan_file):
    plan = admission(plan_file)
    cli, jar = host_preflight()
    require(sha(cli) == plan["launcher_sha256"] and sha(jar) == plan["jar_sha256"], "installed_runtime_changed")
    sdk_env = dict(os.environ, NODE_PATH="C:/isr-mvp/functions/node_modules")
    sdk = json.loads(subprocess.check_output(["node", "-e",
        "console.log(JSON.stringify(require('./functions/experiments/contribution-pending-review/guard').runtime()))"],
        cwd=ROOT, env=sdk_env, timeout=15))
    require(sdk == plan["installed_sdk"], "sdk_runtime_changed")
    runtime = ROOT / "scratch/contribution-rehearsal" / SESSION
    runtime.mkdir(parents=True, exist_ok=False)
    for name in ("temp", "java-temp", "cli-config"):
        (runtime / name).mkdir()
    control = SessionControl(runtime, 75 * 60)
    shutil.copyfile(plan_file, runtime / "admission.json")
    write(runtime / "inventory.json", plan["inventory"])
    write(runtime / "lease.json", {"session_id": SESSION, "expires_at": int(control.outer_wall * 1000),
                                   "grant": secrets.token_hex(24), "human": False})
    write(runtime / "firebase.json", {"emulators": {
        "firestore": {"host": "127.0.0.1", "port": 8080, "websocketPort": 9174},
        "hub": {"host": "127.0.0.1", "port": 44914},
        "logging": {"host": "127.0.0.1", "port": 45914},
        "ui": {"enabled": False}, "singleProjectMode": True}})
    env = os.environ.copy()
    for name in ("GEMINI_API_KEY", "FIREBASE_TOKEN", "GOOGLE_API_KEY", "GOOGLE_CLOUD_QUOTA_PROJECT",
                 "NODE_OPTIONS", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
        env.pop(name, None)
    env.update(CONTRIBUTION_CORRECTION_REHEARSAL="1", GCLOUD_PROJECT=PROJECT,
               FIRESTORE_EMULATOR_HOST="127.0.0.1:8080", GOOGLE_APPLICATION_CREDENTIALS=str(runtime / "forbidden.json"),
               NODE_PATH="C:/isr-mvp/functions/node_modules", JAVA_TOOL_OPTIONS="-Xmx1g -Djava.io.tmpdir=" + str(runtime / "java-temp"),
               XDG_CONFIG_HOME=str(runtime / "cli-config"), TMP=str(runtime / "temp"), TEMP=str(runtime / "temp"),
               FIREBASE_CLI_DISABLE_USAGE_REPORTING="1", START_LOGGING_EMULATOR="true", NO_UPDATE_NOTIFIER="1", CI="1", PYTHONDONTWRITEBYTECODE="1")
    report = {"status": "starting", "session_id": SESSION, "commit": plan["commit"], "cases": [],
              "provider_calls": 0, "live_writes": 0, "supervisor_pid": os.getpid(), "outer_deadline": control.outer_wall}
    emulator = server = None
    lines = queue.Queue(maxsize=64)

    def save():
        write(runtime / "report.json", report)

    def monitor():
        control.check()
        for process in (emulator, server):
            if process is not None:
                require(process.poll() is None, "owned_process_exit")
        if server is not None:
            require(child_memory(server.pid) <= 512 * MIB, "server_memory")
        require(sum(p.stat().st_size for p in runtime.rglob("*") if p.is_file()) <= 128 * MIB, "artifact_budget")

    def ask(command=None, closing=False):
        if command:
            server.stdin.write(json.dumps(command) + "\n")
            server.stdin.flush()
        while True:
            control.check()
            try:
                item = lines.get(timeout=.25)
            except queue.Empty:
                if not closing:
                    monitor()
                continue
            require(item is not None, "server_eof")
            raw = json.loads(item)
            require("error" not in raw, str(raw.get("error", "")))
            control.emit({"kind": "server", "response": raw})
            return raw

    def audit(name):
        require(free_memory() >= GIB, "verifier_memory_prerequisite")
        with (runtime / (name + ".verification")).open("wb") as output:
            worker = subprocess.Popen([sys.executable, str(ROOT / "scripts/verify_contribution_rehearsal.py"), str(runtime / name)],
                                      cwd=ROOT, env=env, stdout=output, stderr=subprocess.STDOUT, creationflags=FLAGS)
            try:
                while worker.poll() is None:
                    control.check()
                    try:
                        require(child_memory(worker.pid) <= 256 * MIB, "verifier_memory")
                    except RuntimeError:
                        if worker.poll() is None:
                            raise
                    time.sleep(.1)
                require(worker.returncode == 0, "independent_audit_failed")
            finally:
                owned_stop(worker)
        proof = json.loads((runtime / (name + ".verification")).read_bytes())
        require(proof["complete"], "audit_incomplete")
        return proof

    with contextlib.ExitStack() as files:
        try:
            emu_out = files.enter_context((runtime / "emulator.log").open("wb"))
            emulator = subprocess.Popen(["node", "-r", str(EXPERIMENT / "startup-network.js"), str(cli),
                                         "emulators:start", "--only", "firestore", "--project", PROJECT,
                                         "--config", str(runtime / "firebase.json"), "--non-interactive"],
                                        cwd=runtime, env=env, stdout=emu_out, stderr=subprocess.STDOUT, creationflags=FLAGS)
            report["emulator_pid"] = emulator.pid
            save()
            startup_deadline = time.monotonic() + 90
            while not all(open_port(port) for port in PORTS[:4]):
                monitor()
                require(time.monotonic() < startup_deadline, "emulator_start_timeout")
                time.sleep(.4)
            require(free_memory() >= GIB, "server_memory_prerequisite")
            server_error = files.enter_context((runtime / "server-error.log").open("wb"))
            server = subprocess.Popen(["node", "--max-old-space-size=256", str(EXPERIMENT / "server.js"), str(runtime)],
                                      cwd=ROOT, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                      stderr=server_error, text=True, encoding="utf8", creationflags=FLAGS)
            report["server_pid"] = server.pid
            save()

            def pump():
                for line in server.stdout:
                    lines.put(line)
                lines.put(None)

            threading.Thread(target=pump, daemon=True).start()
            case_deadline = control.begin("case_1", 120)
            ask()
            smoke()
            for index in range(1, 7):
                case = "case_" + str(index)
                if index > 1:
                    case_deadline = control.begin(case, 120)
                require(free_memory() >= GIB, "case_memory_prerequisite")
                result = ask({"kind": "case", "id": index, "deadline": int(case_deadline * 1000)})
                if index == 6:
                    result["independent"] = audit("automatic-readback.json")
                report["cases"].append({"id": case, "status": "passed", "result": result})
                save()
            require(free_memory() >= GIB, "human_memory_prerequisite")
            deadline = control.begin("human", 45 * 60)
            view = ask({"kind": "human", "deadline": int(deadline * 1000)})
            report["status"] = "human_review"
            report["human"] = view
            save()
            write(runtime / "human-ready.json", view)
            marker = runtime / "author-acceptance.json"
            while not marker.is_file():
                monitor()
                time.sleep(.5)
            require(json.loads(marker.read_bytes()) == {"accepted": True, "session_id": SESSION}, "acceptance_marker")
            result = ask({"kind": "finish"}, closing=True)
            report["final"] = {**result, "independent": audit("final-readback.json")}
            report["status"] = "review_finished"
        except Exception as error:
            report["status"] = "stopped"
            report["reason"] = str(error)[:200]
        finally:
            for process in (server, emulator):
                owned_stop(process)
            for _ in range(20):
                if not any(map(open_port, PORTS)):
                    break
                time.sleep(.25)
            report["ports_closed"] = {str(port): not open_port(port) for port in PORTS}
            report["elapsed_seconds"] = time.time() - control.start_wall
            report["session_spent"] = True
            report["unrun"] = ["case_" + str(i) for i in range(len(report["cases"]) + 1, 7)]
            save()
    return 0 if report["status"] == "review_finished" and all(report["ports_closed"].values()) else 1


if __name__ == "__main__":
    try:
        sys.exit(supervise(Path(sys.argv[1]).resolve()))
    except Exception as error:
        print(str(error)[:200], file=sys.stderr)
        sys.exit(1)