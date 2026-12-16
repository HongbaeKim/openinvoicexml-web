import { pool } from "../800-beta/db.js";

// Private admin queries (21). Only the admin instance (server.ts) uses this file; the public instance never does.
// Same table as 20, no migration. Every write sets updated_at and returns the changed id.

export const ADMIN_PAGE_SIZE = 50;

export interface AdminListQuery {
  q?: string;
  visibility?: string;
  status?: string;
  category?: string;
  pending_replies?: boolean;
  edit_pending?: boolean; // 24
  visitor?: number; // 24
  page: number;
}

function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
}

export async function listTickets(query: AdminListQuery) {
  const where: string[] = [];
  const params: unknown[] = [];
  const q = query.q?.trim();
  if (q) {
    params.push(likePattern(q));
    const n = params.length;
    where.push(
      `(title ILIKE $${n} ESCAPE '\\' OR message ILIKE $${n} ESCAPE '\\' OR email ILIKE $${n} ESCAPE '\\'` +
        ` OR display_name ILIKE $${n} ESCAPE '\\')`,
    );
  }
  for (const key of ["visibility", "status", "category"] as const) {
    if (query[key]) {
      params.push(query[key]);
      where.push(`${key} = $${params.length}`);
    }
  }
  if (query.edit_pending) {
    where.push(
      `(edit_submitted_at IS NOT NULL OR EXISTS (SELECT 1 FROM feedback_comments c
         WHERE c.ticket_id = feedback_tickets.id AND c.edit_submitted_at IS NOT NULL))`,
    );
  }
  if (query.visitor) {
    params.push(query.visitor);
    where.push(
      `(visitor_id = $${params.length} OR EXISTS (SELECT 1 FROM feedback_comments c
         WHERE c.ticket_id = feedback_tickets.id AND c.visitor_id = $${params.length}))`,
    );
  }
  if (query.pending_replies) {
    where.push(`EXISTS (SELECT 1 FROM feedback_comments c WHERE c.ticket_id = feedback_tickets.id AND c.visibility = 'pending')`);
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const total = await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM feedback_tickets ${whereSql}`, params);
  const rows = await pool.query(
    `SELECT id, title, category, email, display_name, consent, visibility, status, answer IS NOT NULL AS answered, created_at,
            (SELECT count(*)::int FROM feedback_comments c WHERE c.ticket_id = feedback_tickets.id) AS replies,
            (SELECT count(*)::int FROM feedback_comments c
              WHERE c.ticket_id = feedback_tickets.id AND c.visibility = 'pending') AS pending_replies,
            visitor_id, (edit_submitted_at IS NOT NULL) AS edit_pending, owner_deleted_at,
            (SELECT count(*)::int FROM feedback_comments c
              WHERE c.ticket_id = feedback_tickets.id AND c.edit_submitted_at IS NOT NULL) AS pending_reply_edits
       FROM feedback_tickets ${whereSql}
      ORDER BY created_at DESC, id DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, ADMIN_PAGE_SIZE, (query.page - 1) * ADMIN_PAGE_SIZE],
  );
  const counts = await pool.query<{ visibility: string; n: number }>(
    `SELECT visibility, count(*)::int AS n FROM feedback_tickets GROUP BY visibility`,
  );
  const pendingReplies = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM feedback_comments WHERE visibility = 'pending'`,
  );
  const pendingEdits = await pool.query<{ n: number }>(
    `SELECT (SELECT count(*) FROM feedback_tickets WHERE edit_submitted_at IS NOT NULL)
          + (SELECT count(*) FROM feedback_comments WHERE edit_submitted_at IS NOT NULL) AS n`,
  );
  return {
    items: rows.rows,
    total: total.rows[0]?.n ?? 0,
    page: query.page,
    pageSize: ADMIN_PAGE_SIZE,
    counts: {
      ...Object.fromEntries(counts.rows.map((r) => [r.visibility, r.n])),
      pending_replies: pendingReplies.rows[0]?.n ?? 0,
      pending_edits: Number(pendingEdits.rows[0]?.n ?? 0),
    },
  };
}

export async function getTicket(id: number) {
  const r = await pool.query(
    `SELECT id, title, category, message, email, display_name, consent, visibility, status, answer,
            answered_at, published_at, closed_at, created_at, updated_at,
            visitor_id, pending_title, pending_message, pending_display_name, edit_submitted_at, edited_at, owner_deleted_at
       FROM feedback_tickets WHERE id = $1`,
    [id],
  );
  return r.rows[0] ?? null;
}

async function update(id: number, set: string, params: unknown[] = [], extraWhere = ""): Promise<boolean> {
  const r = await pool.query(
    `UPDATE feedback_tickets SET ${set}, updated_at = now() WHERE id = $1 ${extraWhere} RETURNING id`,
    [id, ...params],
  );
  return r.rowCount === 1;
}

export async function exists(id: number): Promise<boolean> {
  return ((await pool.query("SELECT 1 FROM feedback_tickets WHERE id = $1", [id])).rowCount ?? 0) === 1;
}

/** Publishes only tickets with consent = true. false = not found OR no consent (the route tells them apart). */
export const approve = (id: number) =>
  update(id, "visibility = 'published', published_at = COALESCE(published_at, now())", [], "AND consent = true");
export const reject = (id: number) => update(id, "visibility = 'rejected'");
export const close = (id: number) => update(id, "status = 'closed', closed_at = now()");
// 24: a ticket deleted by its author (tombstone) can never be reopened.
export const reopen = (id: number) =>
  update(id, "status = CASE WHEN answer IS NULL THEN 'open' ELSE 'answered' END, closed_at = NULL", [], "AND owner_deleted_at IS NULL");
export async function isTombstone(id: number): Promise<boolean> {
  const r = await pool.query("SELECT 1 FROM feedback_tickets WHERE id = $1 AND owner_deleted_at IS NOT NULL", [id]);
  return (r.rowCount ?? 0) === 1;
}
export const setAnswer = (id: number, answer: string) =>
  update(
    id,
    `answer = $2, answered_at = COALESCE(answered_at, now()),
     status = CASE WHEN status = 'closed' THEN 'closed' ELSE 'answered' END`,
    [answer],
  );
export const removeAnswer = (id: number) =>
  update(id, `answer = NULL, answered_at = NULL, status = CASE WHEN status = 'closed' THEN 'closed' ELSE 'open' END`);

export async function deleteTicket(id: number): Promise<boolean> {
  return ((await pool.query("DELETE FROM feedback_tickets WHERE id = $1 RETURNING id", [id])).rowCount ?? 0) === 1;
}

// ---------------------------------------------------------------------------------------------------------------
// 22: replies. Admin replies are published at once (author 'admin', no email). Public replies are moderated.
// ---------------------------------------------------------------------------------------------------------------

export async function listComments(ticketId: number) {
  const r = await pool.query(
    `SELECT id, ticket_id, author, message, email, display_name, consent, visibility, published_at, created_at, updated_at,
            visitor_id, pending_message, pending_display_name, edit_submitted_at, edited_at
       FROM feedback_comments WHERE ticket_id = $1 ORDER BY created_at, id`,
    [ticketId],
  );
  return r.rows;
}

export async function addAdminComment(ticketId: number, message: string): Promise<number | null> {
  const r = await pool.query<{ id: number }>(
    `INSERT INTO feedback_comments (ticket_id, author, message, email, display_name, consent, visibility, published_at)
     SELECT id, 'admin', $2, NULL, NULL, true, 'published', now() FROM feedback_tickets WHERE id = $1
     RETURNING id`,
    [ticketId, message],
  );
  return r.rows[0]?.id ?? null;
}

/** The comment's author, or null if it doesn't exist. */
export async function commentAuthor(id: number): Promise<"public" | "admin" | null> {
  const r = await pool.query<{ author: "public" | "admin" }>("SELECT author FROM feedback_comments WHERE id = $1", [id]);
  return r.rows[0]?.author ?? null;
}

async function updateComment(id: number, set: string, extraWhere: string, params: unknown[] = []): Promise<boolean> {
  const r = await pool.query(
    `UPDATE feedback_comments SET ${set}, updated_at = now() WHERE id = $1 ${extraWhere} RETURNING id`,
    [id, ...params],
  );
  return r.rowCount === 1;
}

/** Only your own (admin) replies can be edited. */
export const editAdminComment = (id: number, message: string) =>
  updateComment(id, "message = $2", "AND author = 'admin'", [message]);
/** Only public replies with consent can be published. */
export const approveComment = (id: number) =>
  updateComment(id, "visibility = 'published', published_at = COALESCE(published_at, now())", "AND author = 'public' AND consent = true");
export const rejectComment = (id: number) => updateComment(id, "visibility = 'rejected'", "AND author = 'public'");

export async function deleteComment(id: number): Promise<boolean> {
  return ((await pool.query("DELETE FROM feedback_comments WHERE id = $1 RETURNING id", [id])).rowCount ?? 0) === 1;
}

export async function commentConsent(id: number): Promise<boolean> {
  const r = await pool.query<{ consent: boolean }>("SELECT consent FROM feedback_comments WHERE id = $1", [id]);
  return r.rows[0]?.consent === true;
}

// 23: drop an unsuitable display name without rejecting the post (the content stays as it is).
export const clearTicketName = (id: number) => update(id, "display_name = NULL");
export const clearCommentName = (id: number) => updateComment(id, "display_name = NULL", "");

// ---------------------------------------------------------------------------------------------------------------
// 24: owner edit drafts and visitor sessions. Never selects password, recovery ID or token hashes.
// ---------------------------------------------------------------------------------------------------------------

// Approve/reject act only on the EXACT draft the admin reviewed: the page sends that draft's edit_submitted_at
// (millisecond ISO, as returned by the admin API). A newer draft saved meanwhile doesn't match → nothing changes.
const SAME_DRAFT = "AND edit_submitted_at IS NOT NULL AND date_trunc('milliseconds', edit_submitted_at) = $2::timestamptz";
export const approveTicketEdit = (id: number, submittedAt: string) =>
  update(
    id,
    `title = pending_title, message = pending_message, display_name = pending_display_name, edited_at = now(),
     pending_title = NULL, pending_message = NULL, pending_display_name = NULL, edit_submitted_at = NULL`,
    [submittedAt],
    SAME_DRAFT,
  );
export const rejectTicketEdit = (id: number, submittedAt: string) =>
  update(
    id,
    "pending_title = NULL, pending_message = NULL, pending_display_name = NULL, edit_submitted_at = NULL",
    [submittedAt],
    SAME_DRAFT,
  );
export const approveCommentEdit = (id: number, submittedAt: string) =>
  updateComment(
    id,
    `message = pending_message, display_name = pending_display_name, edited_at = now(),
     pending_message = NULL, pending_display_name = NULL, edit_submitted_at = NULL`,
    SAME_DRAFT,
    [submittedAt],
  );
export const rejectCommentEdit = (id: number, submittedAt: string) =>
  updateComment(id, "pending_message = NULL, pending_display_name = NULL, edit_submitted_at = NULL", SAME_DRAFT, [
    submittedAt,
  ]);
export async function hasDraft(kind: "ticket" | "comment", id: number): Promise<boolean> {
  const table = kind === "ticket" ? "feedback_tickets" : "feedback_comments";
  const r = await pool.query(`SELECT 1 FROM ${table} WHERE id = $1 AND edit_submitted_at IS NOT NULL`, [id]);
  return (r.rowCount ?? 0) === 1;
}

/** Revokes every session of a visitor (abuse handling). Returns the number of sessions revoked. */
export async function revokeVisitorSessions(visitorId: number): Promise<number | null> {
  const v = await pool.query("SELECT 1 FROM feedback_visitors WHERE id = $1", [visitorId]);
  if ((v.rowCount ?? 0) === 0) return null;
  const r = await pool.query("UPDATE feedback_sessions SET revoked_at = now() WHERE visitor_id = $1 AND revoked_at IS NULL", [
    visitorId,
  ]);
  return r.rowCount ?? 0;
}
