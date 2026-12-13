-- Migration 029: pixel size of each thumbnail, {"<file name>": [width, height]}, so the post page can lay its images out
-- before they have loaded. Filled for new posts by publish_new_posts and for existing ones by scripts/make_sizes.py.
ALTER TABLE posts ADD COLUMN IF NOT EXISTS thumbnail_dims JSONB NOT NULL DEFAULT '{}'::jsonb;
