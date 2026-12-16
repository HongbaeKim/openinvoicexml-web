import type { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import type { PoolClient } from "pg";
import { pool } from "../800-beta/db.js";
import { normaliseDisplayName } from "./display-name.js";
import { normaliseIp } from "./ip-hash.js";
import { COMMENT_MAX, COMMENT_MIN, MESSAGE_MAX, MESSAGE_MIN, TITLE_MAX, TITLE_MIN } from "./schema.js";
import {
  BusyError,
  PASSWORD_MAX,
  PASSWORD_MIN,
  clearSessionCookie,
  createSession,
  hashPassword,
  lockSession,
  newRecoveryId,
  normaliseRecoveryId,
  privateNoStore,
  rateKey,
  readSession,
  readSessionToken,
  recoveryIdHash,
  setSessionCookie,
  siteOriginOk,
  tokenHash,
  verifyPassword,
  type Session,
} from "./visitor.js";

// ---------------------------------------------------------------------------------------------------------------
// 24: sign-in/recovery, "forget this device", "sign out everywhere", password change, new recovery ID, "my posts",
// and owner edit/delete. Every endpoint: exact site Origin (CSRF), private no-store answers, logLevel "warn"
// (no request lines), errors logged as SQLSTATE only. Passwords, recovery IDs, tokens and content are never logged.
// ---------------------------------------------------------------------------------------------------------------

const LOG_LEVEL = "warn";
const NOT_AUTHORIZED = { error: "not_authorized" } as const;
const OWN_PAGE_SIZE = 50;

// Sign-in limits. Per recovery ID: rolling 1 hour, so even someone who knows another person's (secret, random)
// recovery ID can only slow them down for an hour, never lock them out for good; an existing session keeps working.
const LOGIN_FAIL_PER_IP_DAY = 20;
const LOGIN_FAIL_PER_ID_HOUR = 10;
const EDITS_PER_VISITOR_DAY = 20;

function sqlState(err: unknown): string {
  return typeof err === "object" && err !== null && "code" in err ? String((err as { code: unknown }).code) : "unknown";
}

function clean(s: string): string {
  return s
    .replace(/\r\n?/g, "\n")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

function parseId(raw: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(raw)) return null;
  const id = Number(raw);
  return id <= 2147483647 ? id : null;
}

async function countKey(key: Buffer, interval: string): Promise<number> {
  const r = await pool.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM ticket_submissions WHERE ip_hash = $1 AND created_at > now() - $2::interval",
    [key, interval],
  );
  return r.rows[0]?.n ?? 0;
}
const addKey = (key: Buffer, client: Pick<PoolClient, "query"> = pool) =>
  client.query("INSERT INTO ticket_submissions (ip_hash) VALUES ($1)", [key]);

const tooMany = (reply: FastifyReply) =>
  reply.code(429).header("Retry-After", "3600").send({ error: "too_many_attempts" });

/** Guards shared by every endpoint: Origin + no-store; returns the valid session or null. */
async function guard(request: FastifyRequest, reply: FastifyReply): Promise<{ ok: boolean; session: Session | null }> {
  privateNoStore(reply);
  if (!siteOriginOk(request)) {
    reply.code(403).send({ error: "forbidden_origin" });
    return { ok: false, session: null };
  }
  return { ok: true, session: await readSession(request, reply) };
}

const signedOut = (reply: FastifyReply) => reply.code(401).send({ error: "signed_out" });

/** Runs an owner change in one transaction: session re-checked FOR SHARE, then the caller locks its row. */
async function ownerTx<T>(session: Session, fn: (client: PoolClient, visitorId: number) => Promise<T>): Promise<T | null> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const visitorId = await lockSession(client, session.id);
    if (visitorId === null) {
      await client.query("ROLLBACK");
      return null;
    }
    const result = await fn(client, visitorId);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

type EditFields = { title?: string; message: string; displayName: string | null };

function validateEdit(body: Record<string, unknown>, kind: "ticket" | "reply"):
  | { ok: true; fields: EditFields }
  | { ok: false; error: string } {
  if (body.consent !== true) return { ok: false, error: "consent is required" };
  const message = clean(String(body.message ?? ""));
  const name = normaliseDisplayName(body.display_name);
  if (!name.ok) return { ok: false, error: name.error };
  if (kind === "ticket") {
    const title = clean(String(body.title ?? ""));
    if (title.length < TITLE_MIN || title.length > TITLE_MAX || message.length < MESSAGE_MIN || message.length > MESSAGE_MAX) {
      return { ok: false, error: "too_short" };
    }
    return { ok: true, fields: { title, message, displayName: name.value } };
  }
  if (message.length < COMMENT_MIN || message.length > COMMENT_MAX) return { ok: false, error: "too_short" };
  return { ok: true, fields: { message, displayName: name.value } };
}

const editBody = (kind: "ticket" | "reply") => ({
  type: "object",
  required: kind === "ticket" ? ["title", "message", "consent"] : ["message", "consent"],
  properties: {
    ...(kind === "ticket" ? { title: { type: "string", maxLength: TITLE_MAX } } : {}),
    message: { type: "string", maxLength: kind === "ticket" ? MESSAGE_MAX : COMMENT_MAX },
    display_name: { type: "string", maxLength: 60 },
    consent: { type: "boolean" },
  },
  additionalProperties: false,
});
const confirmBody = {
  type: "object",
  required: ["confirm"],
  properties: { confirm: { type: "boolean" } },
  additionalProperties: false,
} as const;
const passwordOk = (p: unknown): p is string =>
  typeof p === "string" && [...p].length >= PASSWORD_MIN && [...p].length <= PASSWORD_MAX;

export const ownerRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const fail = (request: FastifyRequest, reply: FastifyReply, route: string, err: unknown) => {
    if (err instanceof BusyError) return reply.code(503).send({ error: "busy" });
    request.log.error({ route, code: sqlState(err) }, "owner request failed");
    return reply.code(500).send({ error: "internal error" });
  };

  // --- session state (forms use it to decide whether to ask for a password) -----------------------------------
  app.get("/api/tickets/session", { logLevel: LOG_LEVEL }, async (request, reply) => {
    try {
      const g = await guard(request, reply);
      if (!g.ok) return reply;
      const s = g.session;
      return s
        ? { signedIn: true, remember: s.remember, idleExpiresAt: s.idleExpiresAt, absoluteExpiresAt: s.absoluteExpiresAt }
        : { signedIn: false };
    } catch (err) {
      return fail(request, reply, "GET /api/tickets/session", err);
    }
  });

  // --- recovery sign-in: recovery ID + password → all own posts -------------------------------------------------
  app.post<{ Body: { recovery_id: string; password: string; remember?: boolean } }>(
    "/api/tickets/session/login",
    {
      logLevel: LOG_LEVEL,
      schema: {
        body: {
          type: "object",
          required: ["recovery_id", "password"],
          properties: {
            recovery_id: { type: "string", maxLength: 64 },
            password: { type: "string", maxLength: 200 },
            remember: { type: "boolean" },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      try {
        privateNoStore(reply);
        if (!siteOriginOk(request)) return reply.code(403).send({ error: "forbidden_origin" });
        const normalised = normaliseRecoveryId(request.body.recovery_id);
        const ipKey = rateKey("login-ip", normaliseIp(request.ip));
        const idKey = rateKey("login-id", normalised ?? `invalid:${request.body.recovery_id.slice(0, 64)}`);
        if ((await countKey(ipKey, "24 hours")) >= LOGIN_FAIL_PER_IP_DAY) return tooMany(reply);
        if ((await countKey(idKey, "1 hour")) >= LOGIN_FAIL_PER_ID_HOUR) return tooMany(reply);

        const v = normalised
          ? await pool.query<{ id: number; password_hash: string }>(
              "SELECT id, password_hash FROM feedback_visitors WHERE recovery_id_hash = $1",
              [recoveryIdHash(normalised)],
            )
          : null;
        const visitor = v?.rows[0] ?? null;
        // Unknown ID or malformed input → verified against the dummy hash: same answer, similar time.
        const ok = await verifyPassword(request.body.password, visitor?.password_hash ?? null);
        if (!ok || !visitor) {
          await addKey(ipKey);
          await addKey(idKey);
          return reply.code(403).send(NOT_AUTHORIZED);
        }

        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          // Rotation: a session this browser already had is revoked (no session fixation).
          const old = readSessionToken(request);
          if (old) {
            await client.query("UPDATE feedback_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL", [
              tokenHash(old),
            ]);
          }
          const session = await createSession(client, visitor.id, request.body.remember === true);
          await client.query("UPDATE feedback_visitors SET last_seen_at = now() WHERE id = $1", [visitor.id]);
          await client.query("COMMIT");
          setSessionCookie(reply, session.token, session.remember, session.maxAgeSec);
        } catch (err) {
          await client.query("ROLLBACK").catch(() => {});
          throw err;
        } finally {
          client.release();
        }
        return { status: "ok" };
      } catch (err) {
        return fail(request, reply, "POST /api/tickets/session/login", err);
      }
    },
  );

  // --- forget this device ---------------------------------------------------------------------------------------
  app.post("/api/tickets/session/logout", { logLevel: LOG_LEVEL }, async (request, reply) => {
    try {
      privateNoStore(reply);
      if (!siteOriginOk(request)) return reply.code(403).send({ error: "forbidden_origin" });
      const token = readSessionToken(request);
      if (token) {
        await pool.query("UPDATE feedback_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL", [
          tokenHash(token),
        ]);
      }
      clearSessionCookie(reply);
      return { status: "ok" };
    } catch (err) {
      return fail(request, reply, "POST /api/tickets/session/logout", err);
    }
  });

  // --- sign out everywhere --------------------------------------------------------------------------------------
  app.post("/api/tickets/session/logout-all", { logLevel: LOG_LEVEL }, async (request, reply) => {
    try {
      const g = await guard(request, reply);
      if (!g.ok) return reply;
      if (!g.session) return signedOut(reply);
      await pool.query("UPDATE feedback_sessions SET revoked_at = now() WHERE visitor_id = $1 AND revoked_at IS NULL", [
        g.session.visitorId,
      ]);
      clearSessionCookie(reply);
      return { status: "ok" };
    } catch (err) {
      return fail(request, reply, "POST /api/tickets/session/logout-all", err);
    }
  });

  /** Password check for a signed-in visitor (change password / new recovery ID); failures count like sign-ins. */
  async function checkCurrentPassword(request: FastifyRequest, reply: FastifyReply, session: Session, password: string) {
    const ipKey = rateKey("login-ip", normaliseIp(request.ip));
    const visitorKey = rateKey("login-visitor", String(session.visitorId));
    if ((await countKey(ipKey, "24 hours")) >= LOGIN_FAIL_PER_IP_DAY) return tooMany(reply);
    if ((await countKey(visitorKey, "1 hour")) >= LOGIN_FAIL_PER_ID_HOUR) return tooMany(reply);
    const r = await pool.query<{ password_hash: string }>("SELECT password_hash FROM feedback_visitors WHERE id = $1", [
      session.visitorId,
    ]);
    if (!(await verifyPassword(password, r.rows[0]?.password_hash ?? null))) {
      await addKey(ipKey);
      await addKey(visitorKey);
      return reply.code(403).send(NOT_AUTHORIZED);
    }
    return null; // ok
  }

  // --- change the management password (current password required; all OTHER sessions revoked) ------------------
  app.post<{ Body: { current_password: string; new_password: string } }>(
    "/api/tickets/session/change-password",
    {
      logLevel: LOG_LEVEL,
      schema: {
        body: {
          type: "object",
          required: ["current_password", "new_password"],
          properties: { current_password: { type: "string", maxLength: 200 }, new_password: { type: "string", maxLength: 200 } },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      try {
        const g = await guard(request, reply);
        if (!g.ok) return reply;
        if (!g.session) return signedOut(reply);
        if (!passwordOk(request.body.new_password)) return reply.code(400).send({ error: "password_invalid" });
        const denied = await checkCurrentPassword(request, reply, g.session, request.body.current_password);
        if (denied) return denied;
        const newHash = await hashPassword(request.body.new_password);
        const session = g.session;
        const fresh = await ownerTx(session, async (client, visitorId) => {
          await client.query("UPDATE feedback_visitors SET password_hash = $2, password_changed_at = now() WHERE id = $1", [
            visitorId,
            newHash,
          ]);
          // Every session is revoked, including this one, which is replaced by a fresh token (rotation).
          await client.query("UPDATE feedback_sessions SET revoked_at = now() WHERE visitor_id = $1 AND revoked_at IS NULL", [
            visitorId,
          ]);
          return createSession(client, visitorId, session.remember);
        });
        if (!fresh) return signedOut(reply);
        setSessionCookie(reply, fresh.token, fresh.remember, fresh.maxAgeSec);
        return { status: "ok" };
      } catch (err) {
        return fail(request, reply, "POST /api/tickets/session/change-password", err);
      }
    },
  );

  // --- new recovery ID (password required; the old ID stops working at once) ------------------------------------
  app.post<{ Body: { password: string } }>(
    "/api/tickets/session/new-recovery-id",
    {
      logLevel: LOG_LEVEL,
      schema: {
        body: {
          type: "object",
          required: ["password"],
          properties: { password: { type: "string", maxLength: 200 } },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      try {
        const g = await guard(request, reply);
        if (!g.ok) return reply;
        if (!g.session) return signedOut(reply);
        const denied = await checkCurrentPassword(request, reply, g.session, request.body.password);
        if (denied) return denied;
        const recoveryId = newRecoveryId();
        const done = await ownerTx(g.session, async (client, visitorId) => {
          await client.query(
            "UPDATE feedback_visitors SET recovery_id_hash = $2, recovery_rotated_at = now() WHERE id = $1",
            [visitorId, recoveryIdHash(normaliseRecoveryId(recoveryId)!)],
          );
          return true;
        });
        if (!done) return signedOut(reply);
        return { recovery_id: recoveryId };
      } catch (err) {
        return fail(request, reply, "POST /api/tickets/session/new-recovery-id", err);
      }
    },
  );

  // --- my posts (all, including pending; never email, visitor_id or hashes) -------------------------------------
  app.get<{ Querystring: { page?: number } }>(
    "/api/tickets/own",
    {
      logLevel: LOG_LEVEL,
      schema: {
        querystring: {
          type: "object",
          properties: { page: { type: "integer", minimum: 1, maximum: 1000, default: 1 } },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      try {
        const g = await guard(request, reply);
        if (!g.ok) return reply;
        if (!g.session) return signedOut(reply);
        const page = request.query.page ?? 1;
        const offset = (page - 1) * OWN_PAGE_SIZE;
        const v = g.session.visitorId;
        const tickets = await pool.query(
          `SELECT id, title, message, category, display_name, visibility, status, created_at, edited_at,
                  edit_submitted_at IS NOT NULL AS edit_pending, pending_title, pending_message, pending_display_name,
                  answer IS NOT NULL AS answered
             FROM feedback_tickets WHERE visitor_id = $1 ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`,
          [v, OWN_PAGE_SIZE, offset],
        );
        const comments = await pool.query(
          `SELECT c.id, c.ticket_id, t.title AS ticket_title, (t.owner_deleted_at IS NOT NULL) AS ticket_deleted,
                  c.message, c.display_name, c.visibility, c.created_at, c.edited_at,
                  c.edit_submitted_at IS NOT NULL AS edit_pending, c.pending_message, c.pending_display_name
             FROM feedback_comments c JOIN feedback_tickets t ON t.id = c.ticket_id
            WHERE c.visitor_id = $1 AND c.author = 'public'
            ORDER BY c.created_at DESC, c.id DESC LIMIT $2 OFFSET $3`,
          [v, OWN_PAGE_SIZE, offset],
        );
        const totals = await pool.query<{ t: number; c: number }>(
          `SELECT (SELECT count(*)::int FROM feedback_tickets WHERE visitor_id = $1) AS t,
                  (SELECT count(*)::int FROM feedback_comments WHERE visitor_id = $1 AND author = 'public') AS c`,
          [v],
        );
        return {
          tickets: tickets.rows,
          comments: comments.rows,
          totalTickets: totals.rows[0]?.t ?? 0,
          totalComments: totals.rows[0]?.c ?? 0,
          page,
          pageSize: OWN_PAGE_SIZE,
        };
      } catch (err) {
        return fail(request, reply, "GET /api/tickets/own", err);
      }
    },
  );

  // --- ownership marks for one ticket page ("Dein Ticket" / "Deine Antwort") -------------------------------------
  app.get<{ Params: { id: string } }>("/api/tickets/:id/own", { logLevel: LOG_LEVEL }, async (request, reply) => {
    try {
      const g = await guard(request, reply);
      if (!g.ok) return reply;
      const id = parseId(request.params.id);
      if (!g.session || id === null) return { ticket: false, comments: [] };
      const r = await pool.query<{ ticket: boolean; comments: number[] | null }>(
        `SELECT EXISTS (SELECT 1 FROM feedback_tickets WHERE id = $1 AND visitor_id = $2) AS ticket,
                (SELECT array_agg(id ORDER BY id) FROM feedback_comments
                  WHERE ticket_id = $1 AND visitor_id = $2 AND author = 'public') AS comments`,
        [id, g.session.visitorId],
      );
      return { ticket: r.rows[0]?.ticket === true, comments: r.rows[0]?.comments ?? [] };
    } catch (err) {
      return fail(request, reply, "GET /api/tickets/:id/own", err);
    }
  });

  // --- owner edit: draft for published posts, direct for pending, back to pending for rejected -------------------
  async function ownerEdit(request: FastifyRequest, reply: FastifyReply, kind: "ticket" | "reply", rawId: string) {
    const g = await guard(request, reply);
    if (!g.ok) return reply;
    if (!g.session) return signedOut(reply);
    const id = parseId(rawId);
    if (id === null) return reply.code(403).send(NOT_AUTHORIZED);
    const valid = validateEdit(request.body as Record<string, unknown>, kind);
    if (!valid.ok) return reply.code(400).send({ error: valid.error });
    const f = valid.fields;
    const editKey = rateKey("edit", String(g.session.visitorId));
    if ((await countKey(editKey, "24 hours")) >= EDITS_PER_VISITOR_DAY) return tooMany(reply);

    const table = kind === "ticket" ? "feedback_tickets" : "feedback_comments";
    const outcome = await ownerTx(g.session, async (client, visitorId) => {
      const extra = kind === "ticket" ? "AND owner_deleted_at IS NULL" : "AND author = 'public'";
      const row = await client.query<{ visibility: string }>(
        `SELECT visibility FROM ${table} WHERE id = $1 AND visitor_id = $2 ${extra} FOR UPDATE`,
        [id, visitorId],
      );
      const visibility = row.rows[0]?.visibility;
      if (!visibility) return "denied" as const;
      if (visibility === "published") {
        // Draft: the approved version stays public until the admin approves the edit.
        if (kind === "ticket") {
          await client.query(
            `UPDATE feedback_tickets SET pending_title = $2, pending_message = $3, pending_display_name = $4,
                    edit_submitted_at = now(), updated_at = now() WHERE id = $1`,
            [id, f.title, f.message, f.displayName],
          );
        } else {
          await client.query(
            `UPDATE feedback_comments SET pending_message = $2, pending_display_name = $3,
                    edit_submitted_at = now(), updated_at = now() WHERE id = $1`,
            [id, f.message, f.displayName],
          );
        }
      } else if (kind === "ticket") {
        // Pending → direct; rejected → direct and back to pending (one more review).
        await client.query(
          `UPDATE feedback_tickets SET title = $2, message = $3, display_name = $4, visibility = 'pending',
                  pending_title = NULL, pending_message = NULL, pending_display_name = NULL, edit_submitted_at = NULL,
                  updated_at = now() WHERE id = $1`,
          [id, f.title, f.message, f.displayName],
        );
      } else {
        await client.query(
          `UPDATE feedback_comments SET message = $2, display_name = $3, visibility = 'pending',
                  pending_message = NULL, pending_display_name = NULL, edit_submitted_at = NULL, updated_at = now()
            WHERE id = $1`,
          [id, f.message, f.displayName],
        );
      }
      await addKey(editKey, client);
      return "ok" as const;
    });
    if (outcome === null) return signedOut(reply);
    if (outcome === "denied") return reply.code(403).send(NOT_AUTHORIZED);
    return { status: "pending_review" };
  }

  app.post<{ Params: { id: string } }>(
    "/api/tickets/:id/owner-edit",
    { logLevel: LOG_LEVEL, bodyLimit: 16 * 1024, schema: { body: editBody("ticket") } },
    async (request, reply) => {
      try {
        return await ownerEdit(request, reply, "ticket", request.params.id);
      } catch (err) {
        return fail(request, reply, "POST /api/tickets/:id/owner-edit", err);
      }
    },
  );
  app.post<{ Params: { cid: string } }>(
    "/api/tickets/replies/:cid/owner-edit",
    { logLevel: LOG_LEVEL, bodyLimit: 16 * 1024, schema: { body: editBody("reply") } },
    async (request, reply) => {
      try {
        return await ownerEdit(request, reply, "reply", request.params.cid);
      } catch (err) {
        return fail(request, reply, "POST /api/tickets/replies/:cid/owner-edit", err);
      }
    },
  );

  // --- owner delete ---------------------------------------------------------------------------------------------
  // Reply: deleted. Ticket: deleted outright if nobody else contributed; otherwise a tombstone that keeps the
  // official answer and other people's replies, removes the author's own replies there, clears content, name,
  // email and the identity link, and closes the ticket for good (an admin "reopen" refuses tombstones).
  app.post<{ Params: { id: string }; Body: { confirm: boolean } }>(
    "/api/tickets/:id/owner-delete",
    { logLevel: LOG_LEVEL, schema: { body: confirmBody } },
    async (request, reply) => {
      try {
        const g = await guard(request, reply);
        if (!g.ok) return reply;
        if (!g.session) return signedOut(reply);
        const id = parseId(request.params.id);
        if (id === null) return reply.code(403).send(NOT_AUTHORIZED);
        if (request.body.confirm !== true) return reply.code(400).send({ error: "confirm_required" });
        const outcome = await ownerTx(g.session, async (client, visitorId) => {
          const t = await client.query<{ answer: string | null }>(
            "SELECT answer FROM feedback_tickets WHERE id = $1 AND visitor_id = $2 AND owner_deleted_at IS NULL FOR UPDATE",
            [id, visitorId],
          );
          const ticket = t.rows[0];
          if (!ticket) return "denied" as const;
          const others = await client.query<{ n: number }>(
            `SELECT count(*)::int AS n FROM feedback_comments
              WHERE ticket_id = $1 AND (author = 'admin' OR visitor_id IS DISTINCT FROM $2)`,
            [id, visitorId],
          );
          if (ticket.answer === null && (others.rows[0]?.n ?? 0) === 0) {
            await client.query("DELETE FROM feedback_tickets WHERE id = $1", [id]); // own replies cascade
            return "deleted" as const;
          }
          await client.query(
            "DELETE FROM feedback_comments WHERE ticket_id = $1 AND author = 'public' AND visitor_id = $2",
            [id, visitorId],
          );
          await client.query(
            `UPDATE feedback_tickets SET title = '[deleted]', message = '[deleted by its author]', display_name = NULL,
                    email = NULL, visitor_id = NULL, pending_title = NULL, pending_message = NULL,
                    pending_display_name = NULL, edit_submitted_at = NULL, owner_deleted_at = now(),
                    status = 'closed', closed_at = COALESCE(closed_at, now()), updated_at = now()
              WHERE id = $1`,
            [id],
          );
          return "tombstone" as const;
        });
        if (outcome === null) return signedOut(reply);
        if (outcome === "denied") return reply.code(403).send(NOT_AUTHORIZED);
        return { status: outcome };
      } catch (err) {
        return fail(request, reply, "POST /api/tickets/:id/owner-delete", err);
      }
    },
  );

  app.post<{ Params: { cid: string }; Body: { confirm: boolean } }>(
    "/api/tickets/replies/:cid/owner-delete",
    { logLevel: LOG_LEVEL, schema: { body: confirmBody } },
    async (request, reply) => {
      try {
        const g = await guard(request, reply);
        if (!g.ok) return reply;
        if (!g.session) return signedOut(reply);
        const cid = parseId(request.params.cid);
        if (cid === null) return reply.code(403).send(NOT_AUTHORIZED);
        if (request.body.confirm !== true) return reply.code(400).send({ error: "confirm_required" });
        const outcome = await ownerTx(g.session, async (client, visitorId) => {
          const r = await client.query(
            "DELETE FROM feedback_comments WHERE id = $1 AND visitor_id = $2 AND author = 'public' RETURNING id",
            [cid, visitorId],
          );
          return r.rowCount === 1 ? ("deleted" as const) : ("denied" as const);
        });
        if (outcome === null) return signedOut(reply);
        if (outcome === "denied") return reply.code(403).send(NOT_AUTHORIZED);
        return { status: "deleted" };
      } catch (err) {
        return fail(request, reply, "POST /api/tickets/replies/:cid/owner-delete", err);
      }
    },
  );
};
