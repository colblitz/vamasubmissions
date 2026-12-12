-- Point the posts at the WebP thumbnails (run scripts/check_webp.py first). Idempotent.
-- The old URLs are kept in posts_thumbnail_backup. To go back:
--   UPDATE posts p SET thumbnail_url = b.thumbnail_url, thumbnail_urls = b.thumbnail_urls
--   FROM posts_thumbnail_backup b WHERE b.post_id = p.id;
-- Only URLs that end in .png change; GIFs and other URLs are left alone.

BEGIN;
CREATE TABLE IF NOT EXISTS posts_thumbnail_backup (
    post_id INTEGER PRIMARY KEY,
    thumbnail_url TEXT,
    thumbnail_urls TEXT[],
    saved_at TIMESTAMP NOT NULL DEFAULT NOW()
);
INSERT INTO posts_thumbnail_backup (post_id, thumbnail_url, thumbnail_urls)
SELECT id, thumbnail_url, thumbnail_urls FROM posts
ON CONFLICT (post_id) DO NOTHING;

UPDATE posts SET
    thumbnail_urls = ARRAY(
        SELECT regexp_replace(u, '\.png$', '.webp')
        FROM unnest(thumbnail_urls) WITH ORDINALITY AS t(u, i)
        ORDER BY i
    ),
    thumbnail_url = regexp_replace(thumbnail_url, '\.png$', '.webp')
WHERE thumbnail_url LIKE '%.png' OR thumbnail_urls::text LIKE '%.png%';
COMMIT;
