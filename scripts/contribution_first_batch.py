"""Development-only Batch transport. Live admission is disabled."""
import http.client
import re
import time
from pathlib import Path

import contribution_batch as batch
import contribution_count as counts
from contribution_trial import TASKS, digest, encode, parse, require
from contribution_trial_sim import Simulation, write

PROJECT = "isr-mvp-ai-dev"
JOB_HASH = "d36d3c6baac719e0d40dd1ac3ffd1492d79f7165dc6fe6697a621f2f57bd980d"
RECEIPTS = "ddef9a40655a66ac259b2feb9680f4d8d3f46a8f982eea5f0ab1dc573622124e"
RUN = Path("A:/BackUp/isr-mvp/contribution-first-D-v1")
POST = "/v1beta/" + batch.RESOURCE + ":batchGenerateContent"
LIMIT = 2 * 1024 * 1024
INTERVAL = 1800
DAY = 86400


def prepare():
    requests = counts.prepare()
    raw = (TASKS / "Contribution-development-counts.json").read_bytes().replace(b"\r\n", b"\n")
    require(digest(raw) == RECEIPTS, "receipt file")
    evidence = parse(raw)
    identity = evidence["identity"]
    require(identity["project"] == PROJECT and identity["model"] == batch.MODEL and
            identity["manifest"] == counts.PIN and identity["cases"] == counts.CASES, "identity")
    sim = Simulation(TASKS)
    body = encode(batch.batch(sim, "D"))
    require(len(body) == 95154 and digest(body) == JOB_HASH, "job")
    totals = {}
    for key, (binding, _), row, checksum in zip(sim.keys_for("D"), requests, evidence["receipts"],
                                               evidence["receipt_sha256"], strict=True):
        require(digest(encode(row)) == checksum and row == dict(binding, total=counts.checked(row["total"])),
                "receipt")
        totals[key] = row["total"]
    require(len(totals) == 6 and sum(totals.values()) == evidence["total"] == 22055, "counts")
    require(batch.JOB == 15750000 and batch.OUTPUT == 1500, "reservation")
    return sim, body, totals


def exchange(factory, key, name, body):
    connection = factory(counts.HOST, timeout=30)
    try:
        headers = {"x-goog-api-key": key}
        if name is None:
            headers["Content-Type"] = "application/json"
            connection.request("POST", POST, body=body, headers=headers)
        else:
            connection.request("GET", "/v1beta/" + name, headers=headers)
        response = connection.getresponse()
        require(response.status == 200, "transport")
        raw = response.read(LIMIT + 1)
        require(len(raw) <= LIMIT, "size")
        operation = parse(raw)
        require(type(operation) is dict, "operation")
        return operation
    finally:
        connection.close()


def sanitize(rows, keys, secret):
    """Keep only bounded worksheet fields and numeric accounting. Drop diagnostics."""
    saved = []
    for item in rows:
        try:
            key = item["metadata"]["key"]
            require(key in keys, "foreign")
        except (KeyError, TypeError, ValueError):
            saved.append(dict(error="foreign"))
            continue
        row = dict(key=key, error="invalid")
        saved.append(row)
        try:
            require("error" not in item, "provider")
            response = item["response"]
            version = response["modelVersion"]
            require(isinstance(version, str) and re.fullmatch(r"[a-zA-Z0-9._-]{1,100}", version)
                    and secret not in version, "version")
            row["version"] = version
            candidate, = response["candidates"]
            finish = candidate["finishReason"]
            require(isinstance(finish, str) and re.fullmatch("[A-Z_]{1,64}", finish)
                    and secret not in finish, "finish")
            row["finish"] = finish
            part, = candidate["content"]["parts"]
            text = part["text"]
            require(isinstance(text, str) and not part.get("thought"), "text")
            text.encode("utf8")
            clean = re.sub(r"[^\s\"<>@]+@[^\s\"<>@]+|AIza[\w-]{30,}", "[redacted]",
                           text.replace(secret, "[redacted]"))
            row["text"] = clean
            usage = response["usageMetadata"]
            fields = ("promptTokenCount", "candidatesTokenCount", "thoughtsTokenCount", "totalTokenCount")
            row["usage"] = {k: usage[k] for k in fields if k in usage and type(usage[k]) is int}
            require(clean == text and all(type(usage[k]) is int for k in fields if k in usage), "redacted or invalid")
            _, accounting = batch.unpack(item, batch.MODEL)
            row["cost_nanodollars"] = accounting["nanodollars"]
            del row["error"]
        except (KeyError, TypeError, ValueError, AttributeError):
            continue
    return saved


def pin(mode, revision):
    return dict(mode=mode, revision=revision, model=batch.MODEL, project=PROJECT, job=JOB_HASH,
                receipts=RECEIPTS, manifest=counts.PIN, reserved_nanodollars=batch.JOB)


def check_name(name):
    require(isinstance(name, str) and re.fullmatch(r"batches/[A-Za-z0-9_-]{1,180}", name), "resource")


def history(root, identity):
    events = []
    previous = None
    for index, path in enumerate(sorted(root.iterdir())):
        require(path.name == f"{index:03}.json", "ledger gap")
        raw = path.read_bytes()
        entry = parse(raw)
        event = entry["event"]
        require(entry == dict(previous=previous, event=event, checksum=digest(encode(event))), "ledger")
        if index == 0:
            require(event["identity"] == identity and event["deadline"] == event["at"] + DAY, "reservation")
        elif index % 2:
            require(event["state"] in ("pending", "finished", "failed"), "state")
            if event["state"] != "failed":
                check_name(event["name"])
                require(index == 1 or event["name"] == events[1]["name"], "resource drift")
        else:
            require(index <= 96 and events[-1]["state"] == "pending" and
                    event["name"] == events[1]["name"] and event["deadline"] == events[0]["deadline"] and
                    events[-2]["at"] + INTERVAL <= event["at"] <= event["deadline"], "poll history")
        events.append(event)
        previous = digest(raw)
    return events, previous


def append(root, index, previous, event):
    record = dict(previous=previous, event=event, checksum=digest(encode(event)))
    write(root / f"{index:03}.json", record)
    return digest(encode(record))


class Runner:
    def __init__(self, root, factory, clock, secret, identity):
        self.root, self.factory, self.clock = Path(root), factory, clock
        self.secret, self.identity = secret, identity
        self.sim, self.body, self.totals = self._prepare()

    def _prepare(self):
        return prepare()

    def start(self):
        self.root.mkdir(exist_ok=False)
        now = self.clock()
        first = dict(identity=self.identity, at=now, deadline=now + DAY)
        self._dispatch(None, 0, None, first)

    def poll(self):
        events, previous = history(self.root, self.identity)
        require(events and len(events) % 2 == 0 and events[-1]["state"] == "pending", "closed or uncertain")
        now = self.clock()
        deadline = events[0]["deadline"]
        require(len(events) <= 96 and events[-2]["at"] + INTERVAL <= now <= deadline, "poll limit")
        name = events[1]["name"]
        self._dispatch(name, len(events), previous, dict(at=now, deadline=deadline, name=name))

    def _dispatch(self, name, index, previous, reservation):
        link = append(self.root, index, previous, reservation)
        try:
            op = exchange(self.factory, self.secret, name, self.body)
            resource = op["name"]
            check_name(resource)
            require(self.secret not in resource and (name is None or resource == name), "operation drift")
            require("error" not in op, "operation failed")
            state = op.get("metadata", {}).get("state")
            if op.get("done", False) is False:
                require(state in ("BATCH_STATE_PENDING", "BATCH_STATE_RUNNING") and "response" not in op,
                        "unknown state")
                result = dict(state="pending", name=resource)
            else:
                require(op["done"] is True and state in (None, "BATCH_STATE_SUCCEEDED"), "terminal state")
                response = op["response"]
                inline = response.get("output", response)["inlinedResponses"]["inlinedResponses"]
                require(type(inline) is list, "rows")
                result = dict(state="finished", name=resource, rows=sanitize(inline, self.totals, self.secret))
            result["received"] = self.clock()
            if not reservation["at"] <= result["received"] <= reservation["deadline"]:
                result["state"] = "failed"
        except Exception:
            append(self.root, index + 1, link, dict(state="failed"))
            raise ValueError("batch stopped, reservation retained") from None
        append(self.root, index + 1, link, result)
        require(result["state"] != "failed", "late response")


def live(*, resume=False):
    revision = authorized_revision()
    counts.reviewed_source(revision)
    prepare()
    require(RUN.is_absolute() and RUN.exists() == resume, "run location")
    try:
        key = counts.gemini_api.load_key(file_root=counts.KEY_ROOT)
    except Exception:
        raise ValueError("credential unavailable") from None
    require(isinstance(key, str) and key and key.isascii() and key.isprintable(), "credential unavailable")
    runner = Runner(RUN, http.client.HTTPSConnection, time.time, key, pin("provider", revision))
    if resume:
        runner.poll()
    else:
        runner.start()


def authorized_revision():
    raise PermissionError("paid execution disabled pending separate review")
