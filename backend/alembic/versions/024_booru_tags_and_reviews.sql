-- Migration 024: booru tags per post and "reviewed" posts
-- Created: 2026-12-12
-- Idempotent (the deploy script re-runs every migration).
--
-- booru_tags   dictionary of tags: the WD tagger vocabulary (id = Danbooru tag id) plus custom tags (id >= 2000000000)
-- post_tags    one row per (post, tag): state 's' suggested by the model, 'c' confirmed by a person, 'r' rejected by a person;
--              score = best image score x 1000, n5/n7/n9 = images at >= 0.5 / 0.7 / 0.9;
--              active = what search and the post card use (confirmed, or a likely model tag on a post nobody has reviewed yet)
-- posts.reviewed_at/by   a person has looked at the post's tags, characters and series
-- post_reviews log of review actions (the per-value changes go to edit_history as before)

CREATE TABLE IF NOT EXISTS booru_tags (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    category SMALLINT NOT NULL DEFAULT 0,      -- 0 general, 4 character, 100 custom
    n_posts INTEGER NOT NULL DEFAULT 0,        -- posts where the tag is confirmed or likely (ranking and autocomplete)
    hidden BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_booru_tags_key ON booru_tags (LOWER(REPLACE(name, '_', ' ')));
CREATE INDEX IF NOT EXISTS idx_booru_tags_posts ON booru_tags (n_posts DESC);

CREATE TABLE IF NOT EXISTS post_tags (
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES booru_tags(id),
    state CHAR(1) NOT NULL DEFAULT 's' CHECK (state IN ('s', 'c', 'r')),
    score SMALLINT,
    n5 SMALLINT,
    n7 SMALLINT,
    n9 SMALLINT,
    active BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (post_id, tag_id)
);
CREATE INDEX IF NOT EXISTS idx_post_tags_tag_active ON post_tags (tag_id, post_id) WHERE active;

ALTER TABLE posts ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_posts_reviewed_at ON posts (reviewed_at);

CREATE TABLE IF NOT EXISTS post_reviews (
    id SERIAL PRIMARY KEY,
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(20) NOT NULL CHECK (action IN ('review', 'unreview', 'edit', 'legacy')),
    added TEXT[] NOT NULL DEFAULT '{}',
    removed TEXT[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_post_reviews_post ON post_reviews (post_id);
CREATE INDEX IF NOT EXISTS idx_post_reviews_user ON post_reviews (user_id, created_at);
