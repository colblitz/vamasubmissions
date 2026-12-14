"""Reads the rotating backend.log files for the one-time backfill of site_activity_daily.

Live stats no longer come from here: events are written to the table as they happen (activity_service).
"""

import glob
import os
import re
from collections import defaultdict
from datetime import datetime

# Regex patterns for log lines
# Format: "2026-05-10 10:16:19,810 - app.api.posts - INFO - [SEARCH] USERNAME searched [FILTERS] -> N results, page P/T"
SEARCH_PATTERN = re.compile(
    r"^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}),\d+ - app\.api\.posts - INFO - "
    r"\[SEARCH\] (.+?) searched \[(.+?)\] -> (\d+) results, page (\d+)/(\d+)$"
)

# Format: "2026-05-10 21:46:25,495 - app.api.auth - INFO - [LOGIN SUCCESS] USERNAME (patreon_id=..., ...)"
# Also: "[LOGIN SUCCESS - NEW USER] ..."
LOGIN_PATTERN = re.compile(
    r"^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}),\d+ - app\.api\.auth - INFO - "
    r"\[LOGIN SUCCESS(?:\s*-\s*NEW USER)?\] (.+?) \(patreon_id=(\d+),"
)

# Format: "2026-05-10 21:46:25,495 - app.api.auth - INFO - [GUEST LOGIN] ip=1.2.3.4"
GUEST_LOGIN_PATTERN = re.compile(
    r"^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}),\d+ - app\.api\.auth - INFO - \[GUEST LOGIN\] ip=(\S+)$"
)


def _get_log_files(log_dir: str) -> list[str]:
    """Return all log files sorted oldest-first (log.3, log.2, log.1, log)."""
    pattern = os.path.join(log_dir, "backend.log*")
    files = glob.glob(pattern)
    # Rotated files have numeric suffixes; sort so highest number (oldest) comes first
    def sort_key(path):
        base = os.path.basename(path)
        if base == "backend.log":
            return 0  # newest, process last
        try:
            return -int(base.split(".")[-1])  # .3 -> -3, .2 -> -2 etc (oldest first)
        except ValueError:
            return -999
    return sorted(files, key=sort_key)


def daily_rows(log_dir: str) -> list[tuple]:
    """Read every backend.log* file and return (day, kind, key, label, count) rows for site_activity_daily.

    Only for the one-time backfill: from now on events are written to the table as they happen. Page 1 counts as a
    search (and its terms); any page marks the user as having searched. Guest searches carry no IP in the old logs,
    so guest_ip rows come from guest logins only.
    """
    rows: dict[tuple, list] = {}

    def add(day, kind, key, label=None, count=0):
        row = rows.setdefault((day, kind, key), [None, 0])
        row[0] = label or row[0]
        row[1] += count

    for filepath in _get_log_files(log_dir):
        try:
            with open(filepath, "r", encoding="utf-8", errors="replace") as f:
                for line in f:
                    line = line.rstrip("\n")

                    m = SEARCH_PATTERN.match(line)
                    if m:
                        ts_str, username, filters, _results, page_str, _pages = m.groups()
                        day = datetime.strptime(ts_str, "%Y-%m-%d %H:%M:%S").date()
                        first = 1 if int(page_str) == 1 else 0
                        if username != "guest":
                            add(day, "searcher", username, count=first)
                        if first:
                            terms = {"char": defaultdict(int), "series": defaultdict(int), "tag": defaultdict(int)}
                            _extract_popular_terms(filters, terms["char"], terms["series"], terms["tag"])
                            for kind, found in terms.items():
                                for term, n in found.items():
                                    add(day, kind, term, count=n)
                        continue

                    m = LOGIN_PATTERN.match(line)
                    if m:
                        ts_str, username, patreon_id = m.groups()
                        day = datetime.strptime(ts_str, "%Y-%m-%d %H:%M:%S").date()
                        add(day, "login", patreon_id, username.strip())
                        continue

                    m = GUEST_LOGIN_PATTERN.match(line)
                    if m:
                        ts_str, ip = m.groups()
                        day = datetime.strptime(ts_str, "%Y-%m-%d %H:%M:%S").date()
                        add(day, "guest_ip", ip)

        except (OSError, IOError):
            continue

    return [(d, k, key, label, count) for (d, k, key), (label, count) in rows.items()]


# Patterns for extracting individual search terms from the filter string
# Filter string examples:
#   "no filters"
#   "chars=['Saber']"
#   "chars=['Saber', 'Rin']"
#   "series=['Fate/Grand Order']"
#   "tags=['ponytail', 'bikini']"
#   "q='tifa'"
#   "chars=['Tifa'], tags=['bikini']"
_CHARS_RE = re.compile(r"chars=\[([^\]]+)\]")
_SERIES_RE = re.compile(r"series=\[([^\]]+)\]")
_TAGS_RE = re.compile(r"tags=\[([^\]]+)\]")
_TERM_RE = re.compile(r"'([^']+)'")


def _extract_popular_terms(
    filters: str,
    popular_chars: defaultdict,
    popular_series: defaultdict,
    popular_tags: defaultdict,
) -> None:
    """Extract search terms from a filter string and increment counters."""
    m = _CHARS_RE.search(filters)
    if m:
        for term in _TERM_RE.findall(m.group(1)):
            popular_chars[term.strip().lower()] += 1

    m = _SERIES_RE.search(filters)
    if m:
        for term in _TERM_RE.findall(m.group(1)):
            popular_series[term.strip().lower()] += 1

    m = _TAGS_RE.search(filters)
    if m:
        for term in _TERM_RE.findall(m.group(1)):
            popular_tags[term.strip().lower()] += 1
