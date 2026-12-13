#!/usr/bin/env python3
"""Draft the semantic tag groups (docs/TAG_GROUPS.md) from Danbooru's "tag group" wiki pages.

One-off development tool, not part of normal operation. Run against a database that has the vocabulary and post tags loaded:

  DATABASE_URL=postgresql:///vama_rework venv/bin/python scripts/seed_tag_groups.py

It fetches the wiki pages listed in PAGES (cached in /tmp/opencode/tag_group_cache), turns each page into a set of tags,
and gives every tag in use (n_posts > 0, not hidden, general + custom) the group of the pages it appears on.
A tag on several pages gets the group of the first one in PAGES; if their groups differ it is flagged as a conflict. Tags no page covers fall
back to the rules in app/services/tag_groups.py, and anything left over is "other".

Writes:
  app/data/tag_groups.json     {tag name: group slug}  (the draft map; MANUAL entries and wiki results, rules are not stored)
  docs/tag_groups_draft.md     the same, by group with counts, plus conflicts and unmapped tags, for review
"""

import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from sqlalchemy import text  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.services import tag_groups  # noqa: E402

CACHE = "/tmp/opencode/tag_group_cache"
WIKI = "https://danbooru.donmai.us/wiki_pages/{}.json"
OUT_JSON = os.path.join(ROOT, "app", "data", "tag_groups.json")
OUT_MD = os.path.join(os.path.dirname(ROOT), "docs", "tag_groups_draft.md")

# (group slug, Danbooru wiki page), most specific first: a tag on several pages takes the group of the first one.
# A tag whose pages disagree on the group is flagged as a conflict in the review file.
PAGES = [
    ("hair", "tag_group:hair_color"),
    ("hair", "tag_group:hair_styles"),
    ("hair", "tag_group:hair"),
    ("acts", "tag_group:sexual_positions"),
    ("acts", "tag_group:simulated_sex_acts"),
    ("accessories", "tag_group:eyewear"),
    ("accessories", "tag_group:handwear"),
    ("accessories", "tag_group:headwear"),
    ("accessories", "tag_group:accessories"),
    ("accessories", "tag_group:makeup"),
    ("clothing", "tag_group:legwear"),
    ("clothing", "tag_group:sexual_attire"),
    ("clothing", "tag_group:sleeves"),
    ("clothing", "tag_group:cultural_clothing"),
    ("clothing", "tag_group:fashion_style"),
    ("clothing", "tag_group:attire"),
    ("clothing", "tag_group:covering"),
    ("body", "tag_group:pussy"),
    ("body", "tag_group:nudity"),
    ("body", "tag_group:censorship"),
    ("face", "tag_group:eyes_tags"),
    ("face", "tag_group:ears_tags"),
    ("face", "tag_group:face_tags"),
    ("body", "tag_group:posture"),
    ("body", "tag_group:gestures"),
    ("body", "tag_group:hands"),
    ("acts", "tag_group:sex_acts"),
    ("acts", "tag_group:bdsm_and_torture"),
    ("body", "tag_group:breasts_tags"),
    ("body", "tag_group:ass"),
    ("body", "tag_group:body_parts"),
    ("body", "tag_group:shoulders"),
    ("body", "tag_group:feet"),
    ("body", "tag_group:skin_color"),
    ("body", "tag_group:wings"),
    ("accessories", "tag_group:neck_and_neckwear"),
    ("presentation", "tag_group:image_composition"),
    ("presentation", "tag_group:backgrounds"),
    ("presentation", "tag_group:locations"),
]

# Section order and the order the review file lists them in.
PRIORITY = [s for s, _ in tag_groups.GROUPS]

SKIP_SECTIONS = re.compile(r"related|see also|external", re.I)
HEADING = re.compile(r"^h[1-6](?:#[\w-]*)?\.\s*(.*)$")
LINK = re.compile(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]")


def norm(name: str) -> str:
    return re.sub(r"\s+", "_", name.strip().lower())


def fetch(page: str) -> str | None:
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, re.sub(r"[^\w.-]", "_", page) + ".json")
    if os.path.exists(path):
        with open(path) as f:
            return json.load(f).get("body")
    url = WIKI.format(urllib.request.quote(page, safe=":"))
    req = urllib.request.Request(url, headers={"User-Agent": "vamasubmissions-tag-groups/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            data = json.load(r)
    except urllib.error.HTTPError as e:
        print(f"  [missing] {page}: HTTP {e.code}")
        return None
    with open(path, "w") as f:
        json.dump(data, f)
    time.sleep(0.6)
    return data.get("body")


def page_tags(body: str) -> set[str]:
    tags, skipping = set(), False
    for line in body.splitlines():
        m = HEADING.match(line.strip())
        if m:
            skipping = bool(SKIP_SECTIONS.search(m.group(1)))
            continue
        if skipping:
            continue
        for t in LINK.findall(line):
            t = norm(t)
            if t.startswith(("tag_group:", "list_of_", "help:", "howto:", "tag_groups")) or t == "tag_groups":
                continue
            tags.add(t)
    return tags


def used_tags(db) -> dict[str, tuple[int, int]]:
    rows = db.execute(
        text(
            "SELECT name, n_posts, category FROM booru_tags "
            "WHERE n_posts > 0 AND NOT hidden AND category IN (0, 100)"
        )
    ).fetchall()
    return {r[0]: (r[1], r[2]) for r in rows}


def main():
    wiki: dict[str, list[tuple[str, str]]] = defaultdict(list)  # tag -> [(group, page)] in PAGES order
    for slug, page in PAGES:
        body = fetch(page)
        if body is None:
            continue
        tags = page_tags(body)
        print(f"  {slug:12} {page:40} {len(tags)} tags")
        for t in tags:
            wiki[t].append((slug, page))

    db = SessionLocal()
    used = used_tags(db)
    db.close()

    result: dict[str, str] = {}
    source: dict[str, str] = {}
    conflicts: dict[str, list[str]] = {}
    for name in used:
        if name in tag_groups.MANUAL:
            result[name], source[name] = tag_groups.MANUAL[name], "manual"
        elif tag_groups.by_override(name):
            result[name], source[name] = tag_groups.by_override(name), "override"
        elif name in wiki:
            hits = wiki[name]
            result[name], source[name] = hits[0][0], "wiki"
            if len({g for g, _ in hits}) > 1:
                firsts = {}
                for g, p in hits:
                    firsts.setdefault(g, p.split(":")[1])
                conflicts[name] = [f"{g} ({p})" for g, p in firsts.items()]

    rule_hits: dict[str, str] = {}
    unmapped = []
    for name in used:
        if name in result:
            continue
        g = tag_groups.by_rule(name)
        if g:
            rule_hits[name] = g
        else:
            unmapped.append(name)

    total_rows = sum(n for n, _ in used.values())
    covered = lambda names: sum(used[n][0] for n in names)  # noqa: E731
    print(
        f"\n{len(used)} tags in use; wiki/manual {len(result)} ({covered(result) / total_rows:.1%} of rows), "
        f"rules {len(rule_hits)} ({covered(rule_hits) / total_rows:.1%}), "
        f"unmapped {len(unmapped)} ({covered(unmapped) / total_rows:.1%}); {len(conflicts)} conflicts"
    )

    with open(OUT_JSON, "w") as f:
        json.dump(dict(sorted(result.items())), f, indent=0, ensure_ascii=False)
        f.write("\n")
    write_review(used, result, source, conflicts, rule_hits, unmapped, total_rows)
    print(f"wrote {OUT_JSON}\nwrote {OUT_MD}")


def write_review(used, result, source, conflicts, rule_hits, unmapped, total_rows):
    by_group: dict[str, list[tuple[str, str]]] = defaultdict(list)
    for name, g in result.items():
        by_group[g].append((name, source[name]))
    for name, g in rule_hits.items():
        by_group[g].append((name, "rule"))

    def fmt(name, mark=""):
        return f"{name}:{used[name][0]}{mark}"

    out = [
        "# Tag groups: draft for review",
        "",
        "Generated by `backend/scripts/seed_tag_groups.py` from Danbooru's tag-group wiki pages (and `tag_groups.MANUAL` / "
        "`RULES`). Delete this file once the map is settled. Format: `tag:posts`; a trailing `*` marks a tag matched "
        "by a rule rather than a wiki page or the manual map.",
        "",
        f"{len(used)} tags in use, {total_rows:,} active post-tag rows. "
        f"Explicit (wiki or manual): {len(result)} tags, {sum(used[n][0] for n in result) / total_rows:.1%} of rows. "
        f"By rule: {len(rule_hits)} tags, {sum(used[n][0] for n in rule_hits) / total_rows:.1%}. "
        f"Unmapped: {len(unmapped)} tags, {sum(used[n][0] for n in unmapped) / total_rows:.1%}.",
        "",
    ]
    for slug in PRIORITY:
        items = sorted(by_group.get(slug, []), key=lambda t: -used[t[0]][0])
        if not items:
            continue
        out.append(f"## {slug} ({len(items)} tags, {sum(used[n][0] for n, _ in items):,} rows)")
        out.append("")
        out.append(" ".join(fmt(n, "*" if s == "rule" else "") for n, s in items))
        out.append("")
    out.append("## conflicts (tag is on wiki pages of several groups; first one listed won; MANUAL overrides)")
    out.append("")
    for name in sorted(conflicts, key=lambda n: -used[n][0]):
        out.append(f"- {fmt(name)}: {' > '.join(conflicts[name])}")
    out.append("")
    out.append(f"## unmapped ({len(unmapped)} tags, will show as 'other')")
    out.append("")
    out.append(" ".join(fmt(n) for n in sorted(unmapped, key=lambda n: -used[n][0])))
    out.append("")
    with open(OUT_MD, "w") as f:
        f.write("\n".join(out))


if __name__ == "__main__":
    main()
