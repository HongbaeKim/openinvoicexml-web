-- 20: public ticket system. Transactional and safe to rerun: one transaction, IF NOT EXISTS everywhere,
-- CREATE OR REPLACE VIEW. Only adds objects; never drops, alters or deletes, so existing tickets are never touched.
-- Production (existing database): psql -v ON_ERROR_STOP=1 -U app -d app < db/003_create_feedback_tickets.sql
BEGIN;

CREATE TABLE IF NOT EXISTS feedback_tickets (
  id            SERIAL PRIMARY KEY,
  title         TEXT NOT NULL CHECK (char_length(title) BETWEEN 5 AND 150),
  category      TEXT NOT NULL CHECK (category IN ('feedback', 'feature', 'question')),
  message       TEXT NOT NULL CHECK (char_length(message) BETWEEN 20 AND 4000),
  email         TEXT,                    -- required on submit; set to NULL by the retention rule (backend cleanup)
  consent       BOOLEAN NOT NULL,        -- "title + message may be published, email stays private"
  visibility    TEXT NOT NULL DEFAULT 'pending' CHECK (visibility IN ('pending', 'published', 'rejected')),
  status        TEXT NOT NULL DEFAULT 'open'    CHECK (status IN ('open', 'answered', 'closed')),
  answer        TEXT,
  answered_at   TIMESTAMPTZ,
  published_at  TIMESTAMPTZ,
  closed_at     TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS feedback_tickets_public_idx  ON feedback_tickets (visibility, published_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS feedback_tickets_created_idx ON feedback_tickets (created_at);
CREATE INDEX IF NOT EXISTS feedback_tickets_email_idx   ON feedback_tickets (lower(email), created_at);

-- Rolling per-IP limit only: keyed HMAC of the normalised IP (never the raw IP), deleted after 24 h by the cleanup.
CREATE TABLE IF NOT EXISTS ticket_submissions (
  ip_hash     BYTEA NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ticket_submissions_idx ON ticket_submissions (ip_hash, created_at);

-- The ONLY source for public endpoints: published rows, no private columns.
CREATE OR REPLACE VIEW public_tickets AS
  SELECT id, title, category, message, status, answer, answered_at, published_at, closed_at
  FROM feedback_tickets
  WHERE visibility = 'published';

COMMIT;
