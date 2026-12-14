"""Read-only Google Cloud admission for the enrolled scheduled Values project."""
from datetime import datetime, timezone
import json
import math
import subprocess
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from values_pacific_quota import RequestDay, day_bounds

PROJECT = "gen-lang-client-0430055526"
PROJECT_NUMBER = "532414263740"
MODEL = "gemini-3.1-flash-lite"
SERVICE = "generativelanguage.googleapis.com"
METRIC = "serviceruntime.googleapis.com/api/request_count"
DAILY = "GenerateRequestsPerDayPerProjectPerModel-FreeTier"
MINUTE = "GenerateRequestsPerMinutePerProjectPerModel-FreeTier"
TOKENS = "GenerateContentInputTokensPerModelPerMinute-FreeTier"
PEAK_RPM = 14


def gcloud_reader(cli):
    def command(*args):
        result = subprocess.run([str(cli), *args, "--quiet"], check=True, capture_output=True,
                                text=True, timeout=90, creationflags=subprocess.CREATE_NO_WINDOW)
        return result.stdout.strip()
    return command


def verified_limits(command, max_body_bytes):
    billing = command("billing", "projects", "describe", PROJECT, "--format=json")
    state = json.loads(billing)
    if state.get("billingEnabled") is not False or state.get("projectId") != PROJECT:
        raise ValueError("Free project billing could not be verified")
    number = command("projects", "describe", PROJECT, "--format=value(projectNumber)")
    if number != PROJECT_NUMBER:
        raise ValueError("Free project identity could not be verified")
    data = json.loads(command("beta", "quotas", "info", "list", "--service=" + SERVICE,
                              "--project=" + PROJECT, "--format=json"))
    required = {DAILY: 1, MINUTE: PEAK_RPM, TOKENS: PEAK_RPM * max_body_bytes}
    limits = {}
    for quota in data:
        qid = quota["quotaId"]
        if qid in required:
            applicable = [row["details"]["value"] for row in quota["dimensionsInfos"]
                          if row.get("dimensions", {}).get("model") == MODEL
                          and "global" in row.get("applicableLocations", [])]
            if len(applicable) == 1:
                limits[qid] = int(applicable[0])
    if any(limits.get(key, 0) < needed for key, needed in required.items()):
        raise ValueError("Free model rate limits below scheduled requirements")
    return min(500, limits[DAILY])


def project_window(command, now, max_body_bytes, read_usage=None):
    cap = verified_limits(command, max_body_bytes)
    stamp = now()
    start, end = day_bounds(stamp)
    if stamp - start < 300 or end - stamp < 300:
        raise ValueError("outside the monitored quota interval")
    token = command("auth", "print-access-token")
    if not token:
        raise ValueError("Cloud Monitoring authentication unavailable")
    if read_usage is None:
        read_usage = fetch_usage
    # Query across the reset so that recent traffic on either side is considered.
    data = read_usage(token, start - 300, stamp)
    if not isinstance(data, dict) or data.get("nextPageToken") or data.get("executionErrors"):
        raise ValueError("incomplete project request monitoring")
    requests = 0
    for series in data.get("timeSeries", []):
        for point in series["points"]:
            interval = point["interval"]
            end_at = datetime.fromisoformat(interval["endTime"].replace("Z", "+00:00")).timestamp()
            begin_at = datetime.fromisoformat(interval.get("startTime", interval["endTime"]).replace("Z", "+00:00")).timestamp()
            value = point["value"]
            count = float(value["int64Value"] if "int64Value" in value else value["doubleValue"])
            if not math.isfinite(count) or count < 0 or begin_at > end_at or end_at > stamp:
                raise ValueError("invalid project request monitoring")
            if count and end_at > stamp - 300:
                raise ValueError("recent shared-project traffic")
            if end_at > start:
                requests += count
    return RequestDay.from_project(stamp, cap, requests)


def fetch_usage(token, start, end):
    parameters = urlencode({"filter": f'metric.type="{METRIC}" AND resource.labels.service="{SERVICE}"',
                            "interval.startTime": datetime.fromtimestamp(start, timezone.utc).isoformat(),
                            "interval.endTime": datetime.fromtimestamp(end, timezone.utc).isoformat(),
                            "pageSize": 1000})
    url = f"https://monitoring.googleapis.com/v3/projects/{PROJECT}/timeSeries?{parameters}"
    request = Request(url, headers={"Authorization": "Bearer " + token})
    with urlopen(request, timeout=45) as response:
        return json.load(response)
