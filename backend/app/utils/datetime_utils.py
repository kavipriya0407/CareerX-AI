from datetime import datetime, timezone, timedelta
from typing import Annotated, Optional
from pydantic import AfterValidator

# Indian Standard Time (UTC+05:30)
IST = timezone(timedelta(hours=5, minutes=30))


def now_ist() -> datetime:
    """Return current timezone-aware datetime in IST (UTC+05:30)."""
    return datetime.now(IST)


def to_ist(dt: Optional[datetime]) -> Optional[datetime]:
    """
    Normalize naive (SQLite UTC CURRENT_TIMESTAMP) or timezone-aware datetimes
    to explicit IST (UTC+05:30) so clients never misread UTC as local time.
    """
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(IST)


ISTDatetime = Annotated[datetime, AfterValidator(to_ist)]
OptionalISTDatetime = Annotated[Optional[datetime], AfterValidator(to_ist)]
