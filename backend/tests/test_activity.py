"""Site stats: written as events happen, read by the owner, backfilled once from the old logs."""

from datetime import date, timedelta

import pytest
from sqlalchemy import text

from app.models.site_activity import SiteActivityDaily
from app.services import activity_service as svc
from app.utils.log_parser import daily_rows

IP = {"x-real-ip": "203.0.113.7"}


@pytest.fixture(autouse=True)
def empty_table(db):
    db.execute(text("DELETE FROM site_activity_daily"))
    db.commit()


def stats(client, owner, period="all"):
    r = client.get("/api/admin/site-stats", params={"period": period}, headers=owner["headers"])
    assert r.status_code == 200
    return r.json()


def test_only_the_owner_sees_stats(client, patron, admin, owner):
    for who in (patron, admin):
        assert client.get("/api/admin/site-stats", headers=who["headers"]).status_code == 403
    assert "guest_ips" in stats(client, owner)


def test_guest_ips_counted_from_login_and_search(client, owner, guest):
    h = {**guest["headers"], **IP}
    client.get("/api/posts/search", params={"q": "a"}, headers=h)
    client.get("/api/posts/search", params={"q": "a", "page": 2}, headers=h)
    client.get(
        "/api/posts/search",
        params={"q": "a"},
        headers={**guest["headers"], "x-real-ip": "198.51.100.9"},
    )
    s = stats(client, owner)
    ips = {g["ip"]: g["searches"] for g in s["guest_ips"]}
    assert ips["203.0.113.7"] == 1 and ips["198.51.100.9"] == 1
    assert (
        s["unique_visitors_by_guest_ip"] == len(ips) == 3
    )  # the fixture's own login comes from the test client
    assert s["searches_per_user"] == []  # guests are not a "user"


def test_patron_searches_and_popular_terms(client, owner, patron):
    h = patron["headers"]
    client.get(
        "/api/posts/search", params={"characters": "Saber,Rin", "tags": "Ponytail"}, headers=h
    )
    client.get("/api/posts/search", params={"characters": "Saber", "page": 2}, headers=h)
    s = stats(client, owner)
    assert s["unique_visitors_by_search"] == 1
    assert s["searches_per_user"] == [{"username": "test-patron", "count": 1}]
    assert {"term": "saber", "count": 1} in s["most_popular_chars"]
    assert s["most_popular_tags"] == [{"term": "ponytail", "count": 1}]


def test_periods_and_repeated_writes(db, client, owner):
    today = date.today()
    svc.upsert(
        db, [(today - timedelta(days=10), "login", "1", "old", 0), (today, "login", "2", "new", 0)]
    )
    svc.upsert(db, [(today, "login", "2", "new", 0)])
    assert stats(client, owner, "all")["unique_visitors_by_login"] == 2
    assert stats(client, owner, "week")["visitor_names_by_login"] == ["new"]
    assert stats(client, owner, "day")["unique_visitors_by_login"] == 1
    assert db.query(SiteActivityDaily).count() == 2


def test_a_failed_write_never_raises(monkeypatch):
    monkeypatch.setattr(svc, "upsert", lambda *a, **k: 1 / 0)
    svc.record_login("1", "x")


def test_backfill_from_old_format_logs(tmp_path, db):
    (tmp_path / "backend.log").write_text(
        "2026-05-10 10:16:19,810 - app.api.posts - INFO - [SEARCH] bob searched [chars=['Saber'], tags=['x']] -> 3 results, page 1/1\n"
        "2026-05-10 10:16:20,810 - app.api.posts - INFO - [SEARCH] bob searched [chars=['Saber']] -> 3 results, page 2/3\n"
        "2026-05-10 10:17:00,000 - app.api.posts - INFO - [SEARCH] guest searched [no filters] -> 9 results, page 1/1\n"
        "2026-05-10 21:46:25,495 - app.api.auth - INFO - [LOGIN SUCCESS] Bob (patreon_id=42, tier=1, role=patron)\n"
        "2026-05-10 21:47:25,495 - app.api.auth - INFO - [GUEST LOGIN] ip=203.0.113.7\n"
        "not a log line\n"
    )
    rows = {(k, key): (label, count) for _, k, key, label, count in daily_rows(str(tmp_path))}
    assert rows[("searcher", "bob")] == (None, 1)
    assert rows[("char", "saber")] == (None, 1)
    assert rows[("login", "42")] == ("Bob", 0)
    assert rows[("guest_ip", "203.0.113.7")] == (None, 0)
    assert ("searcher", "guest") not in rows
    svc.upsert(db, daily_rows(str(tmp_path)), replace=True)
    svc.upsert(
        db, daily_rows(str(tmp_path)), replace=True
    )  # repeating the backfill changes nothing
    assert db.query(SiteActivityDaily).filter_by(kind="char").one().count == 1
