"""Tags per post, reviews and the review queue, against a copy of the development database."""

from sqlalchemy import text


def _unreviewed(db, n=1, skip=()):
    rows = db.execute(
        text(
            "SELECT p.id FROM posts p WHERE p.status = 'published' AND p.reviewed_at IS NULL "
            "AND (SELECT COUNT(*) FROM post_tags WHERE post_id = p.id AND active) > 30 ORDER BY p.id LIMIT :n"
        ),
        {"n": n + len(skip)},
    ).fetchall()
    return [r[0] for r in rows if r[0] not in skip][:n]


def test_search_by_tag_and_alias(client, patron):
    r = client.get(
        "/api/posts/search", params={"tags": "thighhighs", "limit": 5}, headers=patron["headers"]
    ).json()
    assert r["total"] > 200
    old = client.get(
        "/api/posts/search", params={"tags": "stockings", "limit": 5}, headers=patron["headers"]
    ).json()
    assert old["total"] == r["total"]
    both = client.get(
        "/api/posts/search",
        params={"tags": "thighhighs,glasses", "limit": 5},
        headers=patron["headers"],
    ).json()
    assert 0 < both["total"] < r["total"]
    ex = client.get(
        "/api/posts/search",
        params={"tags": "thighhighs", "exclude_tags": "glasses", "limit": 5},
        headers=patron["headers"],
    ).json()
    assert ex["total"] + both["total"] == r["total"]


def test_cards_show_confirmed_first_and_at_most_ten(client, patron):
    r = client.get(
        "/api/posts/search",
        params={"tags": "thighhighs", "reviewed": "false", "limit": 20},
        headers=patron["headers"],
    ).json()
    assert r["total"] > 0
    for p in r["posts"]:
        assert len(p["tag_items"]) <= 10
        states = [t["state"] for t in p["tag_items"]]
        assert states == sorted(states, key=lambda s: s != "confirmed")
        assert p["tag_total"] >= len(p["tag_items"])
    assert any(p["tag_total"] > 10 for p in r["posts"])


def test_reviewed_filter_and_progress(client, patron):
    a = client.get(
        "/api/posts/search", params={"reviewed": "true", "limit": 1}, headers=patron["headers"]
    ).json()["total"]
    b = client.get(
        "/api/posts/search", params={"reviewed": "false", "limit": 1}, headers=patron["headers"]
    ).json()["total"]
    prog = client.get("/api/review/progress", headers=patron["headers"]).json()
    assert a == prog["reviewed"] and a + b == prog["total"]


def test_tiers_of_an_unreviewed_post(client, patron, db):
    pid = _unreviewed(db)[0]
    t = client.get(f"/api/posts/{pid}/tags", headers=patron["headers"]).json()
    assert not t["reviewed"] and len(t["likely"]) > 10 and t["possible"]
    assert all(i["score"] is not None for i in t["likely"])


def test_edit_confirm_reject_and_review(client, patron, db):
    pid = _unreviewed(db)[0]
    tiers = client.get(f"/api/posts/{pid}/tags", headers=patron["headers"]).json()
    keep = [i["label"] for i in tiers["likely"][:5]]
    drop = tiers["likely"][5]["label"]
    extra = tiers["possible"][0]["label"]
    r = client.post(
        f"/api/posts/{pid}/edit",
        json={"tags": {"add": keep + [extra], "remove": [drop]}, "mark_reviewed": True},
        headers=patron["headers"],
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["reviewed"] and set(body["tags"]) == set(keep + [extra])
    assert drop not in [i["label"] for i in body["tag_items"]]
    # a reviewed post still shows what was confirmed, and the rejected tag stays off
    assert set(keep + [extra]) <= {i["label"] for i in body["tag_items"]}
    again = client.get(f"/api/posts/{pid}/tags", headers=patron["headers"]).json()
    assert drop in [i["label"] for i in again["rejected"]]
    # search follows: the rejected tag no longer finds the post
    found = client.get(
        "/api/posts/search", params={"tags": drop, "limit": 100}, headers=patron["headers"]
    ).json()
    assert pid not in [p["id"] for p in found["posts"]]
    hist = client.get(
        "/api/edits/history", params={"post_id": pid}, headers=patron["headers"]
    ).json()
    assert len(hist["history"]) == 1  # one save, not one row per value
    assert hist["history"][0]["kind"] == "review" and len(hist["history"][0]["changes"]) == 7
    # take the reviewed mark off: the tags stay
    r = client.post(
        f"/api/posts/{pid}/edit", json={"mark_reviewed": False}, headers=patron["headers"]
    ).json()
    assert not r["reviewed"] and r["tag_total"] > 10


def test_patron_cannot_invent_tags_admin_can(client, patron, admin, db):
    pid = _unreviewed(db, 1, skip=())[0]
    bad = client.post(
        f"/api/posts/{pid}/edit",
        json={"tags": {"add": ["definitely not a tag"]}},
        headers=patron["headers"],
    )
    assert bad.status_code == 400
    ok = client.post(
        f"/api/posts/{pid}/edit",
        json={"tags": {"add": ["definitely a custom tag"]}},
        headers=admin["headers"],
    )
    assert ok.status_code == 200 and "definitely a custom tag" in ok.json()["tags"]
    ac = client.get(
        "/api/posts/autocomplete/tags",
        params={"q": "definitely a custom", "limit": 5},
        headers=patron["headers"],
    ).json()
    assert ac == ["definitely a custom tag"]


def test_characters_and_series_without_claiming_the_post(client, patron, db):
    pid = _unreviewed(db, 2)[1]
    r = client.post(
        f"/api/posts/{pid}/edit",
        json={"characters": {"add": ["Test Person"]}, "series": {"add": ["Test Series"]}},
        headers=patron["headers"],
    ).json()
    assert "Test Person" in r["characters"] and "Test Series" in r["series"] and not r["reviewed"]
    r = client.post(
        f"/api/posts/{pid}/edit",
        json={"characters": {"remove": ["test person"]}},
        headers=patron["headers"],
    ).json()
    assert "Test Person" not in r["characters"]


def test_review_queue(client, patron, db):
    n = client.get("/api/review/next", headers=patron["headers"]).json()
    assert n["post"] and n["tags"]["likely"] and n["progress"]["total"] > 4000
    nxt = client.get(
        "/api/review/next", params={"skip": str(n["post"]["id"])}, headers=patron["headers"]
    ).json()
    assert nxt["post"]["id"] != n["post"]["id"]
    client.post(
        f"/api/posts/{n['post']['id']}/edit",
        json={"mark_reviewed": True},
        headers=patron["headers"],
    )
    after = client.get("/api/review/next", headers=patron["headers"]).json()
    assert after["post"]["id"] != n["post"]["id"]


def test_owner_stats_and_no_leaderboard(client, patron, admin, owner):
    assert client.get("/api/review/stats", headers=patron["headers"]).status_code == 403
    assert client.get("/api/review/stats", headers=admin["headers"]).status_code == 403
    s = client.get("/api/review/stats", headers=owner["headers"]).json()
    assert s["progress"]["total"] > 4000 and any(u["reviews"] > 0 for u in s["users"])
    assert client.get("/api/users/leaderboard", headers=patron["headers"]).status_code in (404, 422)


def test_undo_a_tag_edit(client, admin, owner, db):
    pid = _unreviewed(db, 3)[2]
    t = client.get(f"/api/posts/{pid}/tags", headers=admin["headers"]).json()
    label = t["possible"][0]["label"]
    client.post(f"/api/posts/{pid}/edit", json={"tags": {"add": [label]}}, headers=admin["headers"])
    hist = client.get(
        "/api/edits/history", params={"post_id": pid}, headers=admin["headers"]
    ).json()["history"]
    entry = [c for h in hist for c in h["changes"] if c["value"] == label and c["action"] == "ADD"][0]
    assert (
        client.post(f"/api/edits/history/{entry['id']}/undo", headers=owner["headers"]).status_code
        == 200
    )
    t2 = client.get(f"/api/posts/{pid}/tags", headers=admin["headers"]).json()
    assert label not in [i["label"] for i in t2["confirmed"]]


def test_global_edits_no_longer_touch_tags(client, admin):
    r = client.post(
        "/api/global-edits/preview",
        json={"field_name": "tags", "pattern": "x"},
        headers=admin["headers"],
    )
    assert r.status_code == 422


def test_browse_tags(client, patron):
    r = client.get("/api/posts/browse/tags", params={"limit": 5}, headers=patron["headers"])
    assert r.status_code == 200, r.text
    items = r.json()["items"]
    assert items and items[0]["count"] >= items[-1]["count"]
