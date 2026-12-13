-- Migration 027: semantic tag groups (docs/TAG_GROUPS.md). group_slug is filled by `python scripts/load_tags.py groups`
-- from app/data/tag_groups.json and the rules in app/services/tag_groups.py; NULL is the same as 'other'
-- (character tags are not grouped).
ALTER TABLE booru_tags ADD COLUMN IF NOT EXISTS group_slug TEXT;
CREATE INDEX IF NOT EXISTS ix_booru_tags_group_slug ON booru_tags (group_slug);
