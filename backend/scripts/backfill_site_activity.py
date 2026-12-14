"""One-time backfill of site_activity_daily from the existing backend.log files.

  python scripts/backfill_site_activity.py

Run it once after the deploy that adds migration 030. Safe to repeat, and safe after the server has restarted:
per day and key the larger count wins, and the logs hold every event the live recording saw. Guest searches in old
logs have no IP, so older guest IPs come from guest logins only.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.database import SessionLocal  # noqa: E402
from app.services.activity_service import upsert  # noqa: E402
from app.utils.log_parser import daily_rows  # noqa: E402

LOG_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "logs")
CHUNK = 2000


def main() -> None:
    rows = daily_rows(LOG_DIR)
    db = SessionLocal()
    try:
        for i in range(0, len(rows), CHUNK):
            upsert(db, rows[i : i + CHUNK], replace=True)
    finally:
        db.close()
    days = sorted({r[0] for r in rows})
    print(f"{len(rows)} rows" + (f", {days[0]} to {days[-1]}" if days else ""))


if __name__ == "__main__":
    main()
