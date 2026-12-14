-- Migration 030: site usage stats, written as events happen (replaces parsing backend.log on every stats page load).
-- One row per day, kind and key. kind: login (key = patreon id, label = username), searcher (key = username),
-- guest_ip (key = IP), char / series / tag (key = search term). count = searches that day (page 1 only), or 0 for
-- "was seen". Backfill the older days from the logs once, after deploying, with scripts/backfill_site_activity.py.
CREATE TABLE IF NOT EXISTS site_activity_daily (
    day DATE NOT NULL,
    kind VARCHAR(20) NOT NULL,
    key TEXT NOT NULL,
    label TEXT,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, kind, key)
);
CREATE INDEX IF NOT EXISTS ix_site_activity_daily_kind_day ON site_activity_daily (kind, day);
