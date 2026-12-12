-- Migration 025: character / series names suggested for a post (by the title matching in patreon-vault)
-- Created: 2026-12-12
-- Idempotent. A suggestion disappears from the review screen once the name is on the post.

CREATE TABLE IF NOT EXISTS post_name_suggestions (
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    kind VARCHAR(10) NOT NULL CHECK (kind IN ('character', 'series')),
    value TEXT NOT NULL,
    score REAL,
    source VARCHAR(20) NOT NULL DEFAULT 'vault',
    PRIMARY KEY (post_id, kind, value)
);
