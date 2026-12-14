# Tags, reviews and names

How posts get their tags, characters and series, and what "reviewed" means. (Replaces the CLIP experiment in `AI_TAGS_PLAN.md`.)

## The idea

- Every post's images are scored by an automatic tagger (WD ViT v3, the same kind of tags as booru sites). It runs in the
  [patreon-vault](https://github.com/) project on a GPU PC; this site only receives the results (`backend/scripts/load_tags.py`).
- A tag on a post is **suggested** (by the model), **confirmed** or **rejected** (by a person). Search and the post card use *active* tags:
  confirmed ones, plus the model's likely tags that nobody rejected (reviewed post or not).
- A post is **reviewed** when a person has looked at its tags, characters and series. Posts that already had human tags when this was
  introduced (4,103) started as reviewed; they get the model's likely tags too, so they look like every other post.
- Edits apply at once, from any active patron; there is no approval step. Every change is in `edit_history`, review marks in `post_reviews`
  (admins can undo from Activity).
- Characters and series are plain text arrays on the post as before. The vault matches post titles to known names: exact matches are added
  to unreviewed posts, the rest are shown as "Suggested:" chips on the review screen (`post_name_suggestions`).

## Tables (migrations 024, 025, 027)

| table | what |
|---|---|
| `booru_tags` | tag dictionary (migration 027 adds `group_slug`, see `TAG_GROUPS.md`): the WD vocabulary (id = Danbooru tag id, general + character) and custom tags (id >= 2000000000: `hilichurl`, `voting winner`, ...). `n_posts` = posts where it is active, `hidden` = file-description tags (watermark, artist_name, ...). |
| `post_tags` | one row per (post, tag): `state` s/c/r, `score` (best image x 1000), `n5/n7/n9` (images at >= 0.5 / 0.7 / 0.9), `active`. |
| `posts.reviewed_at/by` | the reviewed mark. |
| `post_reviews` | review / unreview / edit / legacy log with what was added and removed. |
| `post_name_suggestions` | character / series names suggested for a post. |

A tag is **likely** when it scores >= 0.7 on at least 2 images or >= 0.95 on one (`n7 >= 2 OR score >= 950`). `active` is recomputed by
`tag_service.recompute_active` after every change and every load.

## Display order

Confirmed tags first, then the most distinctive: `ln(published posts / max(posts with the tag, 20)) * min(n7, 8) / 8`. Tags on most posts
(1girl, solo, breasts) therefore end up last. A search card shows the first 8 plus a "+N" count (`CARD_TAGS` in `PostCard.jsx`; the API sends 10);
the post page lists all of them.

## Screens

- **Search** (`/search`): state lives in the URL (`?q=&character=&tag=&xtag=&no=&reviewed=&from=&to=&page=&sort=&view=browse`). Cards link to the post page;
  the title links to Patreon; clicking a name or tag on a card adds it as a filter.
- **Post page** (`/post/:id`): the heading has the title (Patreon link), characters / series as chips, prev / next with "n of N", a **Tags** button and
  **Edit tags**. The images fill the width in justified rows (each keeps its aspect ratio; the browser measures them as they load, so rows settle briefly).
  The tags sit in a panel that pushes in from the right (a drawer on narrow screens), closed by default. The page is read-only until "Edit tags" is
  pressed (so no accidental clicks); the review queue opens with the panel and edit mode on, and "Looks right" / "Skip" keep them on for the next post.
  In edit mode each tag is a checkbox: ticked = on the post (solid = confirmed, dashed = the tagger's likely guess, kept by "Looks right"); clicking
  only toggles a draft (a tag switched off stays in place, greyed and struck through; one switched on is outlined green; typed-in tags show under "New")
  until "Save n changes" (or "Looks right", which saves and marks reviewed); Discard drops the draft, and leaving the post asks first. Names have
  remove / add controls and are saved at once. Opened from a search (`?from=<search>`) the arrow keys step through those results;
  opened from `/review` (`?queue=1`) "Looks right" and "Skip" move to the next unreviewed post.
- **Review** (`/review`): redirects to the next unreviewed post's page (skipped ids are kept per browser tab).
- Dark mode is wired (`dark:` variants on the new components, class on `<html>`, `localStorage.theme`) but off by default and without a toggle yet.
- Tags are grouped by kind (hair, clothing, body, ...) on the post page ("Group by: Meaning / Confidence") and in Browse > Tags (group chips); see `TAG_GROUPS.md`.

## Loading (backend/scripts/load_tags.py)

All idempotent; confirmed / rejected tags and reviewed posts are never overwritten.

    python scripts/load_tags.py vocab            # booru vocabulary (backend/app/data)
    python scripts/load_tags.py scores FILE      # `vault tags export` -> suggestions
    python scripts/load_tags.py legacy           # old posts.tags -> confirmed tags, posts reviewed (done once)
    python scripts/load_tags.py names FILE       # `vault prod-export labels`
    python scripts/load_tags.py posts FILE       # `vault prod-export posts`: new posts (thumbnails uploaded first)
    python scripts/load_tags.py groups           # semantic group of every tag (TAG_GROUPS.md); `vocab` does this too
    python scripts/load_tags.py recount          # active flags and n_posts

Normal operation needs nothing by hand: the patreon-vault worker on the NAS runs a `prodsync` job every hour. It connects with a restricted SSH key
whose forced command is `backend/scripts/vault_receive.py` (via `deployment-scripts/vault-receive.sh`): it can only ask for the post ids, upload thumbnails
(converted to WebP here) and run the three loaders. `scripts/sync_prod.sh` in patreon-vault does the same from a dev machine for a big catch-up.
To revoke the access, delete the `thevault -> vamasubmissions sync` line from `~deploy/.ssh/authorized_keys`.
The vault side (job, config block, state file, tests) is described in patreon-vault `docs/DEPLOY.md`, section "vamasubmissions link". Since 2026-12-12 this
sync is the only way new VAMA posts reach this site: the dev-machine timers that used to download and import them are retired.

Deploying: `deployment-scripts/deploy-from-local.sh` from the dev machine (push, backup, tracked migrations, build, restart, health check).

Old human tags map to booru names where there is one (`stockings` -> `thighhighs`, `heels` -> `high_heels`; see `LEGACY_TO_BOORU`) and stay
searchable under the old name through `value_aliases`; the rest are custom tags.

## Thumbnails

Thumbnails are WebP (360 px, q80), about 7% of the size of the PNGs they replaced; PNGs of posts that were converted are kept on the server
until someone deletes them (`/mnt/VamaT/thumbnails`). GIFs (motion posts) are unchanged.

## Guest access (blurred images)

Someone without a Patreon account can log in with one shared password (`GUEST_PASSWORD` in `backend/.env`; empty = off; the login page has
"Have a guest password?"). A guest can search, browse and open posts and see names and tags, but every image is blurred, and they cannot
edit, review, make requests or see the admin pages. Changing the password signs every guest out; guest sessions last 7 days
(`GUEST_TOKEN_EXPIRE_DAYS`). After 8 wrong passwords an address waits 10 minutes.

- Every thumbnail has a blurred twin, `static/blur/<post>-b-NNN.webp` (180 px wide, gaussian sigma 17 at 360 px, about 1 KB; see `app/utils/blur.py`).
  The name has none of the real file's random suffix, so a guest cannot work out the real URL. The server swaps the URLs in the search and post
  responses for guests (`get_viewer` in `user_service.py`; write endpoints keep `get_current_user`, which refuses guests with 403).
  The real thumbnails are still public by URL, as before; guests are just never given the URLs.
- New thumbnails get their twin when the vault uploads them (`vault_receive.py`). Existing ones: once per server,

        python scripts/make_blurs.py --check      # how many are missing
        python scripts/make_blurs.py              # makes them (low priority, a few minutes for ~170k); safe to re-run

  `--force` redoes all (after changing the blur; nginx caches `/static/` for 30 days, so rename the directory or expect stale ones).
- Every post also stores the pixel size of each thumbnail (`posts.thumbnail_dims`, `{file name: [w, h]}`, `app/utils/thumb_sizes.py`). The post API
  sends them as `thumbnail_sizes`, lined up with `thumbnail_urls` (a blurred twin has its original's proportions, so guests get them too), and the
  post page uses them to lay the image rows out before the images load. New posts get them in `publish_new_posts`. Existing ones: once per server,

        python scripts/make_sizes.py --check      # how many posts are missing
        python scripts/make_sizes.py              # fills them (reads image headers only); safe to re-run

## Tests

    DEV_TEMPLATE_DB=<a database restored from prod and loaded> PYTHONPATH=. venv/bin/pytest tests

The tests copy that database (`createdb -T`) and drop the copy afterwards.
