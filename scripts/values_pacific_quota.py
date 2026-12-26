"""Pacific request-day admission for the scheduled Free Values runner."""
from dataclasses import dataclass
from datetime import datetime, time, timedelta
import math
from zoneinfo import ZoneInfo

PACIFIC = "America/Los_Angeles"


def day_bounds(timestamp):
    zone = ZoneInfo(PACIFIC)
    day = datetime.fromtimestamp(timestamp, zone).date()
    return tuple(datetime.combine(date, time.min, zone).timestamp()
                 for date in (day, day + timedelta(days=1)))


@dataclass(frozen=True)
class RequestDay:
    start: float
    end: float
    cap: int
    matched: int = 0
    checked_at: float | None = None

    @classmethod
    def from_project(cls, checked_at, daily_limit, project_requests):
        if type(daily_limit) is not int or not 1 <= daily_limit <= 500:
            raise ValueError("unknown Free daily limit")
        if (type(project_requests) not in (int, float)
                or not math.isfinite(project_requests) or project_requests < 0):
            raise ValueError("invalid project request count")
        start, end = day_bounds(checked_at)
        return cls(start, end, max(0, daily_limit - math.ceil(project_requests)), checked_at=checked_at)

    def remaining(self, db, now):
        if not self.start <= now < self.end:
            return 0
        used = sum(db.execute("select count(*) from " + table + " where sent>=?", (self.start,)).fetchone()[0]
                   for table in ("attempts", "previous_attempts"))
        return max(0, self.cap - used + self.matched)
