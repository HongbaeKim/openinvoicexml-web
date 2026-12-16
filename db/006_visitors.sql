-- 24: private visitor identity (one management password + recovery ID), server-side sessions, owner drafts and
-- tombstones. Transactional and safe to rerun. Only additions: two new tables, nullable columns on the two existing
-- tables, and the two public views re-created with public-safe fields APPENDED (005 definitions otherwise).
-- Production: psql -v ON_ERROR_STOP=1 -U app -d app < db/006_visitors.sql
BEGIN;

-- One row per visitor identity. No email, no name, no IP: only the two credential hashes.
CREATE TABLE IF NOT EXISTS feedback_visitors (
  id                    SERIAL PRIMARY KEY,
  recovery_id_hash      BYTEA NOT NULL UNIQUE,          -- SHA-256 of the normalised recovery ID
  password_hash         TEXT  NOT NULL,                 -- scrypt$32768$8$1$<salt>$<hash>
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  password_changed_at   TIMESTAMPTZ,
  recovery_rotated_at   TIMESTAMPTZ
);

-- Server-side sessions. The cookie only carries the token; validity is decided here.
CREATE TABLE IF NOT EXISTS feedback_sessions (
  id                    SERIAL PRIMARY KEY,
  visitor_id            INTEGER NOT NULL REFERENCES feedback_visitors(id) ON DELETE CASCADE,
  token_hash            BYTEA NOT NULL UNIQUE,          -- SHA-256 of the 32-byte token
  remember              BOOLEAN NOT NULL,               -- true: 90-day cookie; false: browser-session cookie
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  idle_expires_at       TIMESTAMPTZ NOT NULL,           -- remember: now()+90 days, else now()+12 hours; renewed on use
  absolute_expires_at   TIMESTAMPTZ NOT NULL,           -- remember: created+1 year, else created+24 hours; never extended
  revoked_at            TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS feedback_sessions_visitor_idx ON feedback_sessions (visitor_id);

ALTER TABLE feedback_tickets
  ADD COLUMN IF NOT EXISTS visitor_id           INTEGER REFERENCES feedback_visitors(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS pending_title        TEXT CHECK (pending_title IS NULL OR char_length(pending_title) BETWEEN 5 AND 150),
  ADD COLUMN IF NOT EXISTS pending_message      TEXT CHECK (pending_message IS NULL OR char_length(pending_message) BETWEEN 20 AND 4000),
  ADD COLUMN IF NOT EXISTS pending_display_name TEXT CHECK (pending_display_name IS NULL OR char_length(pending_display_name) BETWEEN 1 AND 30),
  ADD COLUMN IF NOT EXISTS edit_submitted_at    TIMESTAMPTZ,   -- NOT NULL = a draft waits for review
  ADD COLUMN IF NOT EXISTS edited_at            TIMESTAMPTZ,   -- last APPROVED edit (public "Edited" label)
  ADD COLUMN IF NOT EXISTS owner_deleted_at     TIMESTAMPTZ;   -- tombstone: deleted by its author, never reopened
ALTER TABLE feedback_comments
  ADD COLUMN IF NOT EXISTS visitor_id           INTEGER REFERENCES feedback_visitors(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS pending_message      TEXT CHECK (pending_message IS NULL OR char_length(pending_message) BETWEEN 2 AND 2000),
  ADD COLUMN IF NOT EXISTS pending_display_name TEXT CHECK (pending_display_name IS NULL OR char_length(pending_display_name) BETWEEN 1 AND 30),
  ADD COLUMN IF NOT EXISTS edit_submitted_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS edited_at            TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS feedback_tickets_visitor_idx  ON feedback_tickets (visitor_id);
CREATE INDEX IF NOT EXISTS feedback_comments_visitor_idx ON feedback_comments (visitor_id);

-- Same definitions as 005, public-safe fields APPENDED. Never visitor_id, drafts, emails or hashes.
CREATE OR REPLACE VIEW public_tickets AS
  SELECT id, title, category, message, status, answer, answered_at, published_at, closed_at, display_name,
         edited_at, (owner_deleted_at IS NOT NULL) AS deleted
  FROM feedback_tickets
  WHERE visibility = 'published';

CREATE OR REPLACE VIEW public_comments AS
  SELECT c.id, c.ticket_id, c.author, c.message, c.created_at, c.display_name, c.edited_at
  FROM feedback_comments c
  JOIN feedback_tickets t ON t.id = c.ticket_id
  WHERE c.visibility = 'published' AND c.consent = true AND t.visibility = 'published';

COMMIT;
