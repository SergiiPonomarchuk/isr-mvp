"""Offline Gemini REST envelopes and simulated operations. No network transport."""
import json
from pathlib import Path

from contribution_trial import PIN, digest, encode, parse, require
from contribution_trial_sim import Simulation, write

MODEL = "gemini-3.1-flash-lite"
RESOURCE = "models/" + MODEL
INPUT, OUTPUT = 12000, 1500
# Prices in nanodollars per token, including thought tokens in the output.
IN_RATE, OUT_RATE = 125, 750
JOB = 6 * (INPUT * IN_RATE + OUTPUT * OUT_RATE)
LIMIT = 50_000_000
STAGES = ("D", "H")


def generate(raw):
    data = parse(raw)
    config = dict(temperature=0, candidateCount=1, maxOutputTokens=OUTPUT,
                  thinkingConfig=dict(thinkingLevel="MINIMAL"),
                  responseMimeType="application/json")
    # countTokens includes system instructions but skips generationConfig schemas.
    schema = encode(data.pop("schema")).decode()
    instructions = data.pop("instructions") + "\nReturn one JSON object matching this schema exactly.\n" + schema
    system = dict(parts=[dict(text=instructions)])
    content = dict(role="user", parts=[dict(text=encode(data).decode())])
    return dict(systemInstruction=system, contents=[content], generationConfig=config)


def count_body(request):
    return dict(generateContentRequest=dict(model=RESOURCE, **request))


def batch(sim, stage):
    require(stage in STAGES, "unreviewed stage")
    rows = [dict(request=generate(sim.requests[sim.keys[key]]), metadata=dict(key=key))
            for key in sim.keys_for(stage)]
    require(len(rows) == 6, "batch size")
    return dict(batch=dict(displayName="assessment-" + digest(encode(rows))[:16],
                           inputConfig=dict(requests=dict(requests=rows))))


def manifest(sim):
    require(3 * JOB <= LIMIT, "budget")
    jobs = {}
    for stage in STAGES:
        body = batch(sim, stage)
        payload = encode(body)
        require(len(payload) < 20_000_000, "inline size")
        cases = []
        for row in body["batch"]["inputConfig"]["requests"]["requests"]:
            key = row["metadata"]["key"]
            request = row["request"]
            cases.append(dict(case=sim.keys[key], key=key, request_sha256=digest(encode(request)),
                              count_sha256=digest(encode(count_body(request))), counted_tokens=None))
        jobs[stage] = dict(bytes=len(payload), sha256=digest(payload), cases=cases)
    sources = {name: digest(Path(__file__).with_name(name).read_bytes().replace(b"\r\n", b"\n"))
               for name in ("contribution_batch.py", "contribution_trial_request.py",
                            "contribution_trial.py", "contribution_trial_sim.py", "contribution_source.py")}
    return dict(mode="offline_mock_only", approval=PIN, project=None, execution_authorized=False,
                model=MODEL, api="v1beta", sources=sources, jobs=jobs,
                budget=dict(input_per_request=INPUT, output_including_thinking=OUTPUT,
                            input_nanodollars=IN_RATE, output_nanodollars=OUT_RATE,
                            job_nanodollars=JOB, two_jobs_nanodollars=2*JOB,
                            with_revision_nanodollars=3*JOB, limit_nanodollars=LIMIT,
                            max_counts=18, max_submissions=3, reads_per_job=48, retries=0))


def bounded(value, maximum):
    require(type(value) is int and 0 <= value <= maximum, "token bound")
    return value


def unpack(row, version):
    require("error" not in row, "request error")
    response = row["response"]
    require(response["modelVersion"] == version, "model drift")
    candidate, = response["candidates"]
    require(candidate["finishReason"] == "STOP", "unfinished")
    part, = candidate["content"]["parts"]
    require(isinstance(part["text"], str) and not part.get("thought"), "text")
    usage = response["usageMetadata"]
    prompt = bounded(usage["promptTokenCount"], INPUT)
    visible = bounded(usage["candidatesTokenCount"], OUTPUT)
    thought = bounded(usage.get("thoughtsTokenCount", 0), OUTPUT)
    require(prompt and visible and visible + thought <= OUTPUT and
            usage["totalTokenCount"] == prompt + visible + thought, "usage")
    return part["text"], dict(prompt=prompt, visible=visible, thought=thought,
                              nanodollars=prompt*IN_RATE + (visible+thought)*OUT_RATE)


class OfflineBatch:
    """One simulation directory. Virtual time is minutes since job submission."""
    def __init__(self, directory):
        self.sim = Simulation(directory)
        self.pin = digest(encode(manifest(self.sim)))
        self.sim.lock["adapter"] = self.pin

    def path(self, stage, name):
        require(stage in STAGES, "stage")
        return self.sim.path(stage, name)

    def count(self, stage, key, reply):
        require(key in self.sim.keys_for(stage), "foreign count")
        if stage == "H":
            require(parse((self.sim.root / "freeze").read_bytes()) == self.sim.lock, "freeze")
        path = self.path(stage, key + ".count")
        write(path, dict(pin=self.pin, total=reply.get("totalTokens")))
        self.checked_count(path)

    def checked_count(self, path):
        record = parse(path.read_bytes())
        require(record["pin"] == self.pin and bounded(record["total"], INPUT), "count")

    def submit(self, stage, operation):
        require(digest(encode(manifest(self.sim))) == self.pin, "manifest drift")
        for key in self.sim.keys_for(stage):
            self.checked_count(self.path(stage, key + ".count"))
        self.sim.reserve(stage)
        # An interrupted acknowledgement leaves the full reservation in place.
        require(operation == {"name": "batches/mock-" + stage}, "ambiguous submission")
        write(self.path(stage, "ack"), operation)
        return batch(self.sim, stage)

    def poll(self, stage, minute, operation):
        require(parse(self.path(stage, "reserved").read_bytes()) == self.sim.lock, "pin")
        ack = parse(self.path(stage, "ack").read_bytes())
        require(type(minute) is int and 30 <= minute <= 1440, "deadline")
        for index in range(1, 49):
            path = self.path(stage, "read-" + str(index))
            if not path.exists():
                break
            prior = parse(path.read_bytes())
            require(prior["pending"] and minute >= prior["minute"] + 30, "closed or early")
        else:
            raise ValueError("read limit")
        valid = (isinstance(operation, dict) and operation.get("name") == ack["name"]
                 and "error" not in operation and isinstance(operation.get("metadata", {}), dict))
        pending = (valid and operation.get("done", False) is False and "response" not in operation
                   and operation.get("metadata", {}).get("state") in
                   ("BATCH_STATE_PENDING", "BATCH_STATE_RUNNING"))
        write(path, dict(minute=minute, pending=pending))
        if pending:
            require(minute < 1440, "timeout")
            return None
        require(valid and operation.get("done") is True, "operation")
        response = operation["response"]
        output = response.get("output", response)
        rows = output["inlinedResponses"]["inlinedResponses"]
        require(isinstance(rows, list), "inline responses")
        return self._finish(stage, rows)

    def _finish(self, stage, rows):
        pairs, usage, failures = [], {}, []
        keys = self.sim.keys_for(stage)
        seen = set()
        # Preserve every synthetic first text, including truncated and duplicate replies.
        first = []
        for row in rows:
            try:
                first.append(dict(key=row["metadata"]["key"],
                                  texts=[part.get("text") for c in row["response"]["candidates"]
                                         for part in c["content"]["parts"]]))
            except (KeyError, TypeError, AttributeError):
                first.append(dict(invalid=True))
        write(self.path(stage, "mock-texts"), first)
        for row in rows:
            try:
                key = row["metadata"]["key"]
                require(key in keys and key not in seen, "identity")
                seen.add(key)
                text, counts = unpack(row, MODEL)
                usage[key] = counts
                pairs.append((key, text))
            except (KeyError, ValueError, TypeError, AttributeError):
                failures.append("invalid response")
        write(self.path(stage, "usage"), dict(usage=usage, errors=failures, reserved_nanodollars=JOB))
        if failures and len(pairs) == len(keys):
            # An extra row invalidates the job even if all expected answers arrived.
            write(self.path(stage, "first"), pairs)
            raise ValueError("extra response")
        return self.sim.finish(stage, pairs)


if __name__ == "__main__":
    from tempfile import TemporaryDirectory
    with TemporaryDirectory() as root:
        print(json.dumps(manifest(Simulation(root)), indent=2))
