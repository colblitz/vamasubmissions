"""Guest login: one shared password, read only, every image blurred and no real thumbnail URL ever shown."""

import re

import pytest
from sqlalchemy import text

from app.api import auth as auth_api
from app.core.config import settings
from app.utils.blur import blur_url, blur_urls, parse_thumb_name

HASH_RE = re.compile(r"-t-\d{3}-([0-9a-f]{8})\.")


@pytest.fixture()
def guest(client):
    old = settings.guest_password
    settings.guest_password = "open-sesame"
    auth_api._guest_failures.clear()
    r = client.post("/api/auth/guest", json={"password": "open-sesame"})
    assert r.status_code == 200
    yield {"headers": {"Authorization": "Bearer " + r.json()["access_token"]}, "login": r.json()}
    settings.guest_password = old
    auth_api._guest_failures.clear()


def first_post(client, patron):
    return client.get("/api/posts/search", params={"limit": 1}, headers=patron["headers"]).json()[
        "posts"
    ][0]


def test_blur_names_hide_the_real_file():
    real = "https://vamarequests.com/static/thumbnails/129090487-t-003-ab12cd34.webp"
    assert parse_thumb_name(real) == ("129090487", 3)
    assert blur_url(real) == "https://vamarequests.com/static/blur/129090487-b-003.webp"
    assert (
        blur_url("/static/thumbnails/129090487-t-000-ab12cd34.png")
        == "/static/blur/129090487-b-000.webp"
    )
    legacy = blur_url("https://x/static/thumbnails/135974898-thumbnail-square.webp")
    assert legacy.endswith("/blur/135974898-b-000.webp")
    assert blur_url("/static/thumbnails/Akali_04.jpg") is None
    assert blur_urls(
        ["/static/thumbnails/Akali_04.jpg", "/static/thumbnails/1-t-001-aaaaaaaa.webp"]
    ) == ["/static/blur/1-b-001.webp"]


def test_wrong_password_and_throttle(client):
    old = settings.guest_password
    settings.guest_password = "open-sesame"
    auth_api._guest_failures.clear()
    try:
        for _ in range(auth_api.GUEST_ATTEMPTS):
            assert client.post("/api/auth/guest", json={"password": "nope"}).status_code == 401
        assert client.post("/api/auth/guest", json={"password": "nope"}).status_code == 429
        assert client.post("/api/auth/guest", json={"password": "open-sesame"}).status_code == 429
    finally:
        settings.guest_password = old
        auth_api._guest_failures.clear()


def test_guest_login_is_off_without_a_password(client):
    old = settings.guest_password
    try:
        for off in (None, ""):
            settings.guest_password = off
            assert client.post("/api/auth/guest", json={"password": "x"}).status_code == 404
            assert client.post("/api/auth/guest", json={"password": ""}).status_code == 404
    finally:
        settings.guest_password = old


def test_me_says_guest(client, guest):
    me = client.get("/api/auth/me", headers=guest["headers"]).json()
    assert me["role"] == "guest" and me["tier_name"] == "Read only"
    assert guest["login"]["user"]["role"] == "guest"


def test_search_and_post_show_only_blurred_images(client, guest, patron):
    real = client.get("/api/posts/search", params={"limit": 10}, headers=patron["headers"]).json()
    assert real["posts"] and any(p["thumbnail_urls"] for p in real["posts"])
    seen = client.get("/api/posts/search", params={"limit": 10}, headers=guest["headers"])
    assert seen.status_code == 200
    body = seen.json()
    assert [p["id"] for p in body["posts"]] == [p["id"] for p in real["posts"]]
    assert body["total"] == real["total"]

    secrets = {h for p in real["posts"] for u in p["thumbnail_urls"] for h in HASH_RE.findall(u)}
    assert secrets
    assert not any(h in seen.text for h in secrets)
    by_id = {p["id"]: p for p in real["posts"]}
    for p in body["posts"]:
        assert all("/static/blur/" in u and "-b-" in u for u in p["thumbnail_urls"])
        assert p["thumbnail_url"] is None or "/static/blur/" in p["thumbnail_url"]
        assert len(p["thumbnail_urls"]) == len(by_id[p["id"]]["thumbnail_urls"])

    one = real["posts"][0]
    detail = client.get(f"/api/posts/{one['id']}", headers=guest["headers"])
    assert detail.status_code == 200
    assert not any(h in detail.text for h in HASH_RE.findall(" ".join(one["thumbnail_urls"])))
    assert all("/static/blur/" in u for u in detail.json()["thumbnail_urls"])
    assert detail.json()["title"] == one["title"]

    # the rewrite is only on the guest's copy: a patron still gets the real ones afterwards
    again = client.get(f"/api/posts/{one['id']}", headers=patron["headers"]).json()
    assert again["thumbnail_urls"] and all(
        "/static/thumbnails/" in u for u in again["thumbnail_urls"]
    )


def test_guest_can_read_tags_and_browse(client, guest, patron):
    pid = first_post(client, patron)["id"]
    h = guest["headers"]
    assert client.get(f"/api/posts/{pid}/tags", headers=h).status_code == 200
    assert client.get("/api/posts/browse/tags", headers=h).status_code == 200
    assert (
        client.get("/api/posts/autocomplete/tags", params={"q": "a"}, headers=h).status_code == 200
    )
    assert client.get("/api/posts/post-stats", headers=h).status_code == 200


def test_guest_cannot_write_or_see_patron_things(client, guest, patron):
    pid = first_post(client, patron)["id"]
    h = guest["headers"]
    assert (
        client.post(f"/api/posts/{pid}/edit", json={"mark_reviewed": True}, headers=h).status_code
        == 403
    )
    assert client.post(f"/api/posts/{pid}/view", headers=h).status_code == 403
    assert client.get("/api/review/next", headers=h).status_code == 403
    assert client.get("/api/review/progress", headers=h).status_code == 403
    assert client.get("/api/edits/history", headers=h).status_code == 403
    assert client.get("/api/review/stats", headers=h).status_code == 403


def test_changing_the_password_signs_guests_out(client, guest):
    settings.guest_password = "new-one"
    assert client.get("/api/auth/me", headers=guest["headers"]).status_code == 401
    assert client.get("/api/posts/search", headers=guest["headers"]).status_code == 401


def test_a_forged_guest_token_is_refused(client, guest):
    from app.core.security import create_access_token

    forged = {"Authorization": "Bearer " + create_access_token({"guest": True, "gv": "0" * 16})}
    assert client.get("/api/posts/search", headers=forged).status_code == 401
    no_gv = {"Authorization": "Bearer " + create_access_token({"guest": True})}
    assert client.get("/api/posts/search", headers=no_gv).status_code == 401


def test_post_api_sends_sizes_to_patrons_and_guests(client, guest, patron, db):
    row = db.execute(
        text("SELECT id, thumbnail_urls FROM posts WHERE cardinality(thumbnail_urls) > 1 LIMIT 1")
    ).one()
    names = [u.rsplit("/", 1)[-1] for u in row.thumbnail_urls]
    db.execute(
        text("UPDATE posts SET thumbnail_dims = CAST(:d AS jsonb) WHERE id = :id"),
        {"d": '{"%s": [300, 400]}' % names[0], "id": row.id},
    )
    db.commit()
    try:
        for who in (patron, guest):
            body = client.get(f"/api/posts/{row.id}", headers=who["headers"]).json()
            assert len(body["thumbnail_sizes"]) == len(body["thumbnail_urls"])
            assert body["thumbnail_sizes"][0] == [300, 400]
            assert body["thumbnail_sizes"][1] is None
    finally:
        db.execute(text("UPDATE posts SET thumbnail_dims = '{}' WHERE id = :id"), {"id": row.id})
        db.commit()
