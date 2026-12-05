"""The clinic's time zone. "Today" for validation and summaries is the clinic's calendar day,
not the server's (containers run in UTC), so it matches what staff see in their browsers."""

import os
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

CLINIC_TZ = ZoneInfo(os.environ.get("CLINIC_TZ", "America/Los_Angeles"))


def today() -> date:
    return datetime.now(CLINIC_TZ).date()


# An active patient last seen this long ago or more is overdue for a visit.
OVERDUE_AFTER = timedelta(days=365)
