import type { PoolClient } from "pg";
import { pool } from "../800-beta/db.js";
import { createSession } from "./visitor.js";
import type { CommentLimit, DailyLimit } from "./messages.js";
import { COMMENT_PAGE_SIZE, PAGE_SIZE, type Category, type ListQuery, type Status } from "./schema.js";

export const LIMIT_IP_PER_DAY = 5;
export const LIMIT_EMAIL_PER_DAY = 3;
export const LIMIT_SITE_PER_DAY = 100;
const TICKET_LOCK_KEY = 20; // pg_advisory_xact_lock key: serialises ticket inserts (≤ 100/day, so no contention)

// ---------------------------------------------------------------------------------------------------------------
// Public reads: ONLY from the public_tickets view (published rows, no private columns), and every answer is built
// from an explicit field whitelist, never by spreading a DB row.
// ---------------------------------------------------------------------------------------------------------------

export interface PublicListItem {
  id: number;
  title: string;
  category: Category;
  status: Status;
  published_at: string;
  answered: boolean;
  excerpt: string;
  reply_count: number;
  display_name: string | null;
  deleted: boolean; // 24: tombstone (deleted by its author; others' replies kept)
}

export interface PublicTicket {
  id: number;
  title: string;
  category: Category;
  message: string;
  status: Status;
  answer: string | null;
  answered_at: string | null;
  published_at: string;
  closed_at: string | null;
  reply_count: number;
  display_name: string | null;
  edited_at: string | null; // 24: last approved edit
  deleted: boolean;
  comments: PublicComment[];
}

/** 22: one published reply on a published ticket (from the public_comments view; no private fields). */
export interface PublicComment {
  id: number;
  author: "public" | "admin";
  message: string;
  created_at: string;
  display_name: string | null; // always null for admin replies (shown as OpenInvoiceXML)
  edited_at: string | null;
}

type Row = Record<string, unknown>;
const iso = (v: unknown): string | null => (v instanceof Date ? v.toISOString() : v == null ? null : String(v));

function toPublicListItem(r: Row): PublicListItem {
  return {
    id: Number(r.id),
    title: String(r.title),
    category: r.category as Category,
    status: r.status as Status,
    published_at: iso(r.published_at) ?? "",
    answered: r.answered === true,
    excerpt: String(r.excerpt),
    reply_count: Number(r.reply_count ?? 0),
    display_name: r.display_name == null ? null : String(r.display_name),
    deleted: r.deleted === true,
  };
}

function toPublicComment(r: Row): PublicComment {
  return {
    id: Number(r.id),
    author: r.author === "admin" ? "admin" : "public",
    message: String(r.message),
    created_at: iso(r.created_at) ?? "",
    display_name: r.author === "admin" || r.display_name == null ? null : String(r.display_name),
    edited_at: iso(r.edited_at),
  };
}

function toPublicTicket(r: Row, comments: PublicComment[]): PublicTicket {
  return {
    id: Number(r.id),
    title: String(r.title),
    category: r.category as Category,
    message: String(r.message),
    status: r.status as Status,
    answer: r.answer == null ? null : String(r.answer),
    answered_at: iso(r.answered_at),
    published_at: iso(r.published_at) ?? "",
    closed_at: iso(r.closed_at),
    reply_count: Number(r.reply_count ?? 0),
    display_name: r.display_name == null ? null : String(r.display_name),
    edited_at: iso(r.edited_at),
    deleted: r.deleted === true,
    comments,
  };
}

/** ILIKE pattern that matches `q` literally (%, _ and \ escaped). */
function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
}

export async function listPublicTickets(
  query: ListQuery,
): Promise<{ items: PublicListItem[]; total: number }> {
  const where: string[] = [];
  const params: unknown[] = [];
  const q = query.q?.trim();
  if (q) {
    params.push(likePattern(q));
    where.push(`(title ILIKE $${params.length} ESCAPE '\\' OR message ILIKE $${params.length} ESCAPE '\\')`);
  }
  if (query.category) {
    params.push(query.category);
    where.push(`category = $${params.length}`);
  }
  if (query.status) {
    params.push(query.status);
    where.push(`status = $${params.length}`);
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  const total = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM public_tickets ${whereSql}`,
    params,
  );
  const rows = await pool.query(
    `SELECT id, title, category, status, published_at, answer IS NOT NULL AS answered, left(message, 200) AS excerpt,
            display_name, deleted,
            (SELECT count(*)::int FROM public_comments pc WHERE pc.ticket_id = public_tickets.id) AS reply_count
       FROM public_tickets ${whereSql}
      ORDER BY published_at DESC, id DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, PAGE_SIZE, (query.page - 1) * PAGE_SIZE],
  );
  return { items: rows.rows.map(toPublicListItem), total: total.rows[0]?.n ?? 0 };
}

export async function getPublicTicket(id: number): Promise<PublicTicket | null> {
  const r = await pool.query(
    `SELECT id, title, category, message, status, answer, answered_at, published_at, closed_at, display_name,
            edited_at, deleted,
            (SELECT count(*)::int FROM public_comments pc WHERE pc.ticket_id = public_tickets.id) AS reply_count
       FROM public_tickets WHERE id = $1`,
    [id],
  );
  const row = r.rows[0] as Row | undefined;
  return row ? toPublicTicket(row, await listPublicComments(id, 1)) : null;
}

/** 22: one page of published replies, oldest first. Only from public_comments (published reply AND ticket, consent). */
export async function listPublicComments(ticketId: number, page: number): Promise<PublicComment[]> {
  const r = await pool.query(
    `SELECT id, author, message, created_at, display_name, edited_at FROM public_comments WHERE ticket_id = $1
      ORDER BY created_at, id LIMIT $2 OFFSET $3`,
    [ticketId, COMMENT_PAGE_SIZE, (page - 1) * COMMENT_PAGE_SIZE],
  );
  return r.rows.map((row: Row) => toPublicComment(row));
}

export async function isPublicTicket(id: number): Promise<boolean> {
  return ((await pool.query("SELECT 1 FROM public_tickets WHERE id = $1", [id])).rowCount ?? 0) === 1;
}

// ---------------------------------------------------------------------------------------------------------------
// Create: count + insert in one transaction under an advisory lock, so parallel requests can't exceed a limit.
// The counts filter by time themselves, so correctness never depends on the cleanup having run.
// ---------------------------------------------------------------------------------------------------------------

// ---------------------------------------------------------------------------------------------------------------
// 24: every new post belongs to a visitor identity: the signed-in one, or a new one created in the SAME transaction
// (visitor + session + post), so a failed insert never leaves an identity or session behind.
// ---------------------------------------------------------------------------------------------------------------

export const LIMIT_IDENTITIES_PER_IP_DAY = 5;

export type Owner =
  | { visitorId: number }
  | { create: { recoveryIdHash: Buffer; passwordHash: string; remember: boolean; identityKey: Buffer } };

export interface NewSession {
  token: string;
  remember: boolean;
  maxAgeSec: number;
}

type Attached = { ok: true; visitorId: number; session: NewSession | null } | { ok: false; retryAfterSec: number };

async function attachOwner(client: PoolClient, owner: Owner): Promise<Attached> {
  if ("visitorId" in owner) return { ok: true, visitorId: owner.visitorId, session: null };
  const c = owner.create;
  const r = await client.query<{ n: number; retry: number | null }>(
    `SELECT count(*)::int AS n, ${RETRY_SQL} AS retry FROM ticket_submissions
      WHERE ip_hash = $1 AND created_at > now() - interval '24 hours'`,
    [c.identityKey],
  );
  const row = r.rows[0];
  if (row && row.n >= LIMIT_IDENTITIES_PER_IP_DAY) return { ok: false, retryAfterSec: row.retry ?? 60 };
  const v = await client.query<{ id: number }>(
    "INSERT INTO feedback_visitors (recovery_id_hash, password_hash) VALUES ($1, $2) RETURNING id",
    [c.recoveryIdHash, c.passwordHash],
  );
  const visitorId = v.rows[0]!.id;
  const session = await createSession(client, visitorId, c.remember);
  await client.query("INSERT INTO ticket_submissions (ip_hash) VALUES ($1)", [c.identityKey]);
  return { ok: true, visitorId, session };
}

export interface NewTicket {
  title: string;
  category: Category;
  message: string;
  email: string;
  displayName: string | null;
}

export type CreateResult =
  | { ok: true; session: NewSession | null }
  | { ok: false; limit: DailyLimit; retryAfterSec: number }
  | { ok: false; limit: "identity_day"; retryAfterSec: number };

// Seconds until the oldest counted row leaves the 24 h window (that frees one slot).
const RETRY_SQL = `GREATEST(1, CEIL(EXTRACT(EPOCH FROM (min(created_at) + interval '24 hours' - now()))))::int`;

export async function createTicket(ticket: NewTicket, ipHash: Buffer, owner: Owner): Promise<CreateResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1)", [TICKET_LOCK_KEY]);

    const checks: [DailyLimit, number, string, unknown[]][] = [
      ["ip_day", LIMIT_IP_PER_DAY, "ticket_submissions WHERE ip_hash = $1 AND", [ipHash]],
      ["email_day", LIMIT_EMAIL_PER_DAY, "feedback_tickets WHERE lower(email) = lower($1) AND", [ticket.email]],
      ["site_day", LIMIT_SITE_PER_DAY, "feedback_tickets WHERE", []],
    ];
    for (const [limit, max, from, params] of checks) {
      const r = await client.query<{ n: number; retry: number | null }>(
        `SELECT count(*)::int AS n, ${RETRY_SQL} AS retry FROM ${from} created_at > now() - interval '24 hours'`,
        params,
      );
      const row = r.rows[0];
      if (row && row.n >= max) {
        await client.query("ROLLBACK");
        return { ok: false, limit, retryAfterSec: row.retry ?? 60 };
      }
    }

    const attached = await attachOwner(client, owner);
    if (!attached.ok) {
      await client.query("ROLLBACK");
      return { ok: false, limit: "identity_day", retryAfterSec: attached.retryAfterSec };
    }
    await client.query(
      `INSERT INTO feedback_tickets (title, category, message, email, consent, display_name, visitor_id)
       VALUES ($1, $2, $3, $4, true, $5, $6)`,
      [ticket.title, ticket.category, ticket.message, ticket.email, ticket.displayName, attached.visitorId],
    );
    await client.query("INSERT INTO ticket_submissions (ip_hash) VALUES ($1)", [ipHash]);
    await client.query("COMMIT");
    return { ok: true, session: attached.session };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// ---------------------------------------------------------------------------------------------------------------
// 22: create a public reply. Own rolling 24 h budgets: IP via ticket_submissions with the "comment:"-scoped hash,
// email and site-wide via feedback_comments, so ticket and reply counts never affect each other.
// The ticket row is locked FOR SHARE in the same transaction: a concurrent close (UPDATE) waits until this reply is
// committed, and a reply that starts after a close sees status = 'closed'. No reply can slip in "during" a close.
// ---------------------------------------------------------------------------------------------------------------

export const LIMIT_COMMENT_IP_PER_DAY = 10;
export const LIMIT_COMMENT_EMAIL_PER_DAY = 5;
export const LIMIT_COMMENT_SITE_PER_DAY = 200;
const COMMENT_LOCK_KEY = 22;

export type CreateCommentResult =
  | { ok: true; session: NewSession | null }
  | { ok: false; reason: "identity_limit"; retryAfterSec: number }
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "closed" }
  | { ok: false; reason: "limit"; limit: CommentLimit; retryAfterSec: number };

export async function createComment(
  ticketId: number,
  comment: { message: string; email: string; displayName: string | null },
  ipHash: Buffer,
  owner: Owner,
): Promise<CreateCommentResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1)", [COMMENT_LOCK_KEY]);
    const t = await client.query<{ visibility: string; status: string; deleted: boolean }>(
      "SELECT visibility, status, owner_deleted_at IS NOT NULL AS deleted FROM feedback_tickets WHERE id = $1 FOR SHARE",
      [ticketId],
    );
    const ticket = t.rows[0];
    if (!ticket || ticket.visibility !== "published") {
      await client.query("ROLLBACK");
      return { ok: false, reason: "not_found" };
    }
    if (ticket.status === "closed" || ticket.deleted) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "closed" };
    }

    const checks: [CommentLimit, number, string, unknown[]][] = [
      ["comment_ip_day", LIMIT_COMMENT_IP_PER_DAY, "ticket_submissions WHERE ip_hash = $1 AND", [ipHash]],
      [
        "comment_email_day",
        LIMIT_COMMENT_EMAIL_PER_DAY,
        "feedback_comments WHERE author = 'public' AND lower(email) = lower($1) AND",
        [comment.email],
      ],
      ["comment_site_day", LIMIT_COMMENT_SITE_PER_DAY, "feedback_comments WHERE author = 'public' AND", []],
    ];
    for (const [limit, max, from, params] of checks) {
      const r = await client.query<{ n: number; retry: number | null }>(
        `SELECT count(*)::int AS n, ${RETRY_SQL} AS retry FROM ${from} created_at > now() - interval '24 hours'`,
        params,
      );
      const row = r.rows[0];
      if (row && row.n >= max) {
        await client.query("ROLLBACK");
        return { ok: false, reason: "limit", limit, retryAfterSec: row.retry ?? 60 };
      }
    }

    const attached = await attachOwner(client, owner);
    if (!attached.ok) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "identity_limit", retryAfterSec: attached.retryAfterSec };
    }
    await client.query(
      `INSERT INTO feedback_comments (ticket_id, author, message, email, consent, display_name, visitor_id)
       VALUES ($1, 'public', $2, $3, true, $4, $5)`,
      [ticketId, comment.message, comment.email, comment.displayName, attached.visitorId],
    );
    await client.query("INSERT INTO ticket_submissions (ip_hash) VALUES ($1)", [ipHash]);
    await client.query("COMMIT");
    return { ok: true, session: attached.session };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
