-- 23: optional public display names. Transactional and safe to rerun. Only additions: two nullable columns, and the
-- two public views re-created with display_name APPENDED (same definitions as 003 / 004 otherwise). Existing rows keep
-- display_name NULL (= "Anonym" / "Anonymous").
-- Production: psql -v ON_ERROR_STOP=1 -U app -d app < db/005_display_names.sql
BEGIN;

ALTER TABLE feedback_tickets
  ADD COLUMN IF NOT EXISTS display_name TEXT
  CHECK (display_name IS NULL OR char_length(display_name) BETWEEN 1 AND 30);
ALTER TABLE feedback_comments
  ADD COLUMN IF NOT EXISTS display_name TEXT
  CHECK (display_name IS NULL OR char_length(display_name) BETWEEN 1 AND 30);

CREATE OR REPLACE VIEW public_tickets AS
  SELECT id, title, category, message, status, answer, answered_at, published_at, closed_at, display_name
  FROM feedback_tickets
  WHERE visibility = 'published';

CREATE OR REPLACE VIEW public_comments AS
  SELECT c.id, c.ticket_id, c.author, c.message, c.created_at, c.display_name
  FROM feedback_comments c
  JOIN feedback_tickets t ON t.id = c.ticket_id
  WHERE c.visibility = 'published' AND c.consent = true AND t.visibility = 'published';

COMMIT;
