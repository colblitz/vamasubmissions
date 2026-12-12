-- Migration 026: the CLIP "AI tag suggestions" experiment is replaced by post_tags (migration 024).
-- The rows were exported to ~/vamasubmissions-backups/ai_tag_suggestions-*.csv before this was applied.
DROP TABLE IF EXISTS ai_tag_suggestions;
