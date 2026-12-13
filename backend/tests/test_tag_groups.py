"""Semantic tag groups: the map file, the rules, the loader and the `group` field of /tags."""

import json
import os

from sqlalchemy import text

from app.services import tag_groups, tag_loader
from tests.test_tags import _unreviewed

MAP = os.path.join(os.path.dirname(tag_groups.__file__), "..", "data", "tag_groups.json")


def _pairs_hook(pairs):
    names = [k for k, _ in pairs]
    assert len(names) == len(set(names)), "a tag is mapped twice in tag_groups.json"
    return dict(pairs)


def test_map_file_is_valid():
    with open(MAP) as f:
        mapping = json.load(f, object_pairs_hook=_pairs_hook)
    assert mapping
    assert set(mapping.values()) <= set(tag_groups.SLUGS)
    assert "other" not in mapping.values()


def test_group_of_examples():
    expected = {
        "long_hair": "hair",
        "blue_eyes": "face",
        "large_breasts": "body",
        "nipples": "body",
        "spread_legs": "body",
        "thighhighs": "clothing",
        "choker": "accessories",
        "fellatio": "acts",
        "cum_in_pussy": "acts",
        "pov": "presentation",
        "indoors": "presentation",
        "1girl": "subject",
        "manhwa": "meta",
        "voting winner": "meta",
        "video": "meta",
        "this_tag_does_not_exist": "other",
    }
    for name, group in expected.items():
        assert tag_groups.group_of(name) == group, name


def test_rules_catch_unlisted_tags():
    assert tag_groups.by_rule("teal_hair") == "hair"
    assert tag_groups.by_rule("chair") != "hair"
    assert tag_groups.by_override("cum_on_hair") == "acts"
    assert tag_groups.by_override("sweater") == "clothing"
    assert tag_groups.group_of("sweater_vest") == "clothing"


def test_top_tags_are_grouped(db):
    rows = db.execute(
        text(
            "SELECT name, n_posts FROM booru_tags WHERE n_posts > 0 AND NOT hidden AND category IN (0, 100) "
            "ORDER BY n_posts DESC LIMIT 300"
        )
    ).fetchall()
    total = sum(n for _, n in rows)
    covered = sum(n for name, n in rows if tag_groups.group_of(name) != "other")
    assert covered / total >= 0.9, [name for name, _ in rows if tag_groups.group_of(name) == "other"]


def test_assign_groups_is_idempotent_and_skips_characters(db):
    tag_loader.assign_groups(db, log=lambda *_: None)
    again = tag_loader.assign_groups(db, log=lambda *_: None)
    assert again["changed"] == 0
    assert db.execute(
        text("SELECT COUNT(*) FROM booru_tags WHERE category = 4 AND group_slug IS NOT NULL")
    ).scalar() == 0
    assert db.execute(
        text("SELECT group_slug FROM booru_tags WHERE name = 'long_hair'")
    ).scalar() == "hair"


def test_tags_endpoint_has_group_and_order(client, patron, db):
    pid = _unreviewed(db)[0]
    t = client.get(f"/api/posts/{pid}/tags", headers=patron["headers"]).json()
    assert [g["slug"] for g in t["groups"]] == tag_groups.SLUGS
    items = t["confirmed"] + t["likely"] + t["possible"] + t["rejected"]
    assert items and all(i["group"] in tag_groups.SLUGS for i in items)
    assert any(i["group"] != "other" for i in items)
