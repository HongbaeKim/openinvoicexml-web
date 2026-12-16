import type { FastifyBaseLogger } from "fastify";
import { pool } from "../800-beta/db.js";

// Runs at startup and every 15 minutes, outside any submission transaction (a rolled-back submission can't undo it,
// and it runs even when nobody submits). Same timer pattern as the trusted-proxy refresh. Logs counts and SQLSTATE
// codes only, never row content.
const INTERVAL_MS = 15 * 60 * 1000;

const STEPS: [name: string, sql: string][] = [
  // IP hashes: at most 24 h (+ up to one interval).
  ["ipHashes", `DELETE FROM ticket_submissions WHERE created_at < now() - interval '24 hours'`],
  // Email: 6 months after closing, never longer than 12 months after submission, whatever the status.
  [
    "emails",
    `UPDATE feedback_tickets SET email = NULL, updated_at = now()
      WHERE email IS NOT NULL
        AND (created_at < now() - interval '12 months'
             OR (status = 'closed' AND closed_at < now() - interval '6 months'))`,
  ],
  // 22: reply emails follow the ticket rule (6 months after the ticket is closed, never longer than 12 months).
  [
    "replyEmails",
    `UPDATE feedback_comments c SET email = NULL, updated_at = now()
      WHERE c.email IS NOT NULL
        AND (c.created_at < now() - interval '12 months'
             OR EXISTS (SELECT 1 FROM feedback_tickets t
                         WHERE t.id = c.ticket_id AND t.status = 'closed' AND t.closed_at < now() - interval '6 months'))`,
  ],
  // 22: pending (never approved) and rejected replies: deleted 30 days after submission.
  [
    "replies",
    `DELETE FROM feedback_comments WHERE visibility IN ('pending', 'rejected') AND created_at < now() - interval '30 days'`,
  ],
  // 24: sessions 7 days after they expired or were revoked.
  [
    "sessions",
    `DELETE FROM feedback_sessions
      WHERE (revoked_at IS NOT NULL AND revoked_at < now() - interval '7 days')
         OR idle_expires_at < now() - interval '7 days' OR absolute_expires_at < now() - interval '7 days'`,
  ],
  // 24: an identity with no posts and no sign-in for 12 months (its sessions cascade).
  [
    "visitors",
    `DELETE FROM feedback_visitors v
      WHERE v.last_seen_at < now() - interval '12 months'
        AND NOT EXISTS (SELECT 1 FROM feedback_tickets t WHERE t.visitor_id = v.id)
        AND NOT EXISTS (SELECT 1 FROM feedback_comments c WHERE c.visitor_id = v.id)`,
  ],
  // 24: owner drafts not reviewed within 30 days.
  [
    "ticketDrafts",
    `UPDATE feedback_tickets SET pending_title = NULL, pending_message = NULL, pending_display_name = NULL,
            edit_submitted_at = NULL, updated_at = now() WHERE edit_submitted_at < now() - interval '30 days'`,
  ],
  [
    "replyDrafts",
    `UPDATE feedback_comments SET pending_message = NULL, pending_display_name = NULL,
            edit_submitted_at = NULL, updated_at = now() WHERE edit_submitted_at < now() - interval '30 days'`,
  ],
  // 24: a tombstone that has neither an official answer nor any reply left.
  [
    "tombstones",
    `DELETE FROM feedback_tickets t WHERE t.owner_deleted_at IS NOT NULL AND t.answer IS NULL
        AND NOT EXISTS (SELECT 1 FROM feedback_comments c WHERE c.ticket_id = t.id)`,
  ],
  // Pending (never approved) and rejected tickets: deleted 30 days after submission.
  [
    "tickets",
    `DELETE FROM feedback_tickets WHERE visibility IN ('pending', 'rejected') AND created_at < now() - interval '30 days'`,
  ],
];

function sqlState(err: unknown): string {
  return typeof err === "object" && err !== null && "code" in err ? String((err as { code: unknown }).code) : "unknown";
}

async function runOnce(log: FastifyBaseLogger): Promise<void> {
  const counts: Record<string, number> = {};
  for (const [name, sql] of STEPS) {
    try {
      counts[name] = (await pool.query(sql)).rowCount ?? 0;
    } catch (err) {
      log.error({ step: name, code: sqlState(err) }, "ticket cleanup step failed");
    }
  }
  if (Object.values(counts).some((n) => n > 0)) log.info(counts, "ticket cleanup");
}

export function startTicketCleanup(log: FastifyBaseLogger): () => void {
  void runOnce(log);
  const timer = setInterval(() => void runOnce(log), INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
