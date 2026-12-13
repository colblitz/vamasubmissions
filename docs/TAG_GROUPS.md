# Semantic tag groups

Status: **designed, not built.** Written 2026-12-12 alongside the post-page redesign (see `PROJECT_LOG.md`).

## Why

Posts now carry 60 to 100+ tags from the tagger, and the vocabulary has 10,857 tags. A flat list (even a neat grid) is
hard to scan. The tagger only gives two categories (general, character), which says nothing about *what kind* of
tag it is. Grouping tags by meaning (hair, clothing, pose, ...) helps in three places:

1. **Review page.** The tag grid gets headings, so a reviewer can check "hair and eyes" at a glance, then
   "clothing", instead of scanning 100 mixed tags.
2. **Browse tab.** "Tags" can be filtered by group (Clothing, Pose, ...) before listing, instead of one list of 1,873
   used tags sorted by count.
3. **Search filters (later).** The tag box can show the group of each suggestion.

## How concentrated the tags are (prod copy, 2026-12-12)

| | tags |
|---|---|
| general + custom tags active on at least one post | 1,873 |
| on at least 20 posts | 452 |
| on at least 100 posts | 193 |

The top 100 tags make up 65.5% of all active post-tag rows, the top 300 make up 88.7%, the top 500 make up 94.5%,
and the top 1,000 make up 98.6%. A curated map of roughly 500 tags therefore covers about 95% of what a reviewer sees. The long tail goes to
"Other" or is caught by suffix rules.

## Groups

About ten groups, ordered the way a reviewer works. Slugs are stable; display names can change.

| slug | name | examples |
|---|---|---|
| `subject` | People | 1girl, 1boy, solo, solo_focus, multiple_girls, hetero, mature_female |
| `hair` | Hair | long_hair, black_hair, ponytail, twintails, bangs, braid, hair_ornament |
| `face` | Face and expression | blue_eyes, blush, open_mouth, smile, closed_eyes, tongue_out, looking_at_viewer |
| `body` | Body | large_breasts, navel, thighs, ass, dark_skin, muscular, collarbone, pubic_hair |
| `nudity` | Nudity and anatomy | nude, nipples, pussy, penis, erection, uncensored, censored, mosaic_censoring |
| `clothing` | Clothing | dress, thighhighs, bikini, school_uniform, panties, bra, torn_clothes |
| `accessories` | Accessories | choker, glasses, earrings, jewelry, gloves, hat |
| `pose` | Pose and camera | lying, on_back, spread_legs, all_fours, from_behind, from_side, pov |
| `acts` | Acts and fluids | sex, vaginal, oral, fellatio, paizuri, cowgirl_position, cum, cum_in_pussy, sweat, saliva |
| `setting` | Setting and objects | indoors, outdoors, bed, window, beach, night, bed_sheet |
| `other` | Other | everything unmapped; custom tags until someone files them |

Character tags (booru category 4) are not grouped; they only feed the Characters field.

## Data

- **Source of truth: a file in the repo**, `backend/app/data/tag_groups.json`, mapping tag name to group slug:
  `{"long_hair": "hair", "thighhighs": "clothing", ...}`. It is keyed by tag name, not id, so the vault (which shares
  the Danbooru ids) can reuse the same file.
- **Rules fill the gaps.** A short ordered list of patterns in `backend/app/services/tag_groups.py` is applied to
  tags that are not in the file: `_hair$` and `^hair_` give `hair`, `_eyes$` gives `face`, `_dress$` and `_shirt$`
  give `clothing`, `^cum_` gives `acts`, and so on. The explicit map always wins.
- **Table.** Migration `027`: `booru_tags.group_slug text` (nullable; null is the same as `other`), indexed. The loader
  (`python scripts/load_tags.py groups`) applies the map and rules to every tag. It is idempotent, and new tags
  from a vocabulary load are grouped the same way.
- Custom tags (id >= 2,000,000,000) are grouped by the same map by name, otherwise `other`. An admin screen to file
  custom tags is a later nicety, not needed to start.

## API

- `GET /api/posts/{id}/tags`: every item gets `group` (slug). The response also lists the group order, so the
  client doesn't hardcode it.
- `GET /api/posts/tag-groups`: `[{slug, name, tags, posts}]` for the Browse tab.
- `GET /api/posts/browse/tags?group=clothing`: the existing browse endpoint gets an optional `group`
  filter.
- Card tag chips don't change; they stay ordered by distinctiveness.

## UI

- **Review / post page:** the tag grid is split into sections by group (heading, then aligned columns).
  Within a section, tags keep the distinctiveness order. Confirmed tags stay pinned in their group, not in
  a separate block. A "Group by: meaning / confidence" switch keeps the current Confirmed / Suggested / Less
  likely view available. The group order above is the section order, and "Other" is last and collapsed.
- **Browse tab, Tags:** a row of group chips (All, Hair, Clothing, ...). Picking one lists that group's tags
  with counts; picking a tag searches as before.
- **Search page (later):** the tag autocomplete shows a small group label next to each suggestion.

## Curating the map

1. `scripts/tag_groups_report.py` lists unmapped tags by `n_posts` (descending) with the group the rules
   would pick, and the coverage so far. Run it after each batch of curation.
2. Work through it until the explicit map covers the top ~500 tags and the rules cover the obvious families.
   Aim for at least 95% of active rows outside `other`.
3. A test (`backend/tests/test_tag_groups.py`) fails if a group slug in the file is unknown, a name is
   mapped twice with different groups, or coverage of the top 300 tags drops below 90%.
4. A new vocabulary load that adds tags prints the new unmapped names, so the map doesn't silently rot.

Starting point: the first pass can be drafted from the vault's existing data (the 13 chips in `vault/tags.json`
and `booru_hide.json` already classify a few dozen tags), then reviewed by hand. Don't try to generate the
whole map with a model without reading it; a wrong group is worse than "Other".

## Phases

1. Rules plus a first hand-curated map (about 300 tags), migration, loader, `group` in `/tags`. No UI change yet.
2. Review page sections ("Group by meaning").
3. Browse tab group chips and `/tag-groups`.
4. Finish the map to 500+ tags, and add the report script and the coverage test.
5. Optional: admin screen for custom tags, group labels in search autocomplete.

## Open questions

- Is the nudity vs. acts split right, or should they be one group? (Reviewers may want to check "explicit"
  tags in one place.)
- Should tags be allowed in two groups (for example `thighhighs` is clothing and also body-adjacent)? The design
  says one group per tag to keep sections disjoint; revisit if that feels wrong in use.
