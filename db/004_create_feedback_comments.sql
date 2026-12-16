-- 22: community replies. Transactional and safe to rerun (IF NOT EXISTS, CREATE OR REPLACE VIEW). Only adds objects;
-- existing tables and views are not altered. Deleting a ticket deletes its replies (ON DELETE CASCADE).
-- Production (existing database): psql -v ON_ERROR_STOP=1 -U app -d app < db/004_create_feedback_comments.sql
BEGIN;

CREATE TABLE IF NOT EXISTS feedback_comments (
  id            SERIAL PRIMARY KEY,
  ticket_id     INTEGER NOT NULL REFERENCES feedback_tickets(id) ON DELETE CASCADE,
  author        TEXT NOT NULL CHECK (author IN ('public', 'admin')),
  message       TEXT NOT NULL CHECK (char_length(message) BETWEEN 2 AND 2000),
  email         TEXT,                  -- public: required on submit, NULL after retention; admin: always NULL
  consent       BOOLEAN NOT NULL,      -- admin replies: true
  visibility    TEXT NOT NULL DEFAULT 'pending' CHECK (visibility IN ('pending', 'published', 'rejected')),
  published_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (author = 'public' OR (email IS NULL AND visibility = 'published'))
);
CREATE INDEX IF NOT EXISTS feedback_comments_thread_idx  ON feedback_comments (ticket_id, visibility, created_at, id);
CREATE INDEX IF NOT EXISTS feedback_comments_created_idx ON feedback_comments (created_at);
CREATE INDEX IF NOT EXISTS feedback_comments_email_idx   ON feedback_comments (lower(email), created_at);

-- The ONLY source for public reads: published replies with consent, on published tickets; no private columns.
CREATE OR REPLACE VIEW public_comments AS
  SELECT c.id, c.ticket_id, c.author, c.message, c.created_at
  FROM feedback_comments c
  JOIN feedback_tickets t ON t.id = c.ticket_id
  WHERE c.visibility = 'published' AND c.consent = true AND t.visibility = 'published';

COMMIT;
