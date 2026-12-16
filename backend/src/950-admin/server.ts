import Fastify, { type FastifyBaseLogger, type FastifyInstance, type FastifyReply } from "fastify";
import rateLimit from "@fastify/rate-limit";
import { createHash, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as repo from "./repository.js";

// ---------------------------------------------------------------------------------------------------------------
// Private ticket admin (21): a SECOND Fastify instance in the backend process, on ADMIN_PORT (3001) inside the
// container, published only on the VPS loopback (127.0.0.1:3101, docker-compose.yml) and reached through an SSH
// tunnel. nginx never proxies to it, and the public instance (port 3000) registers none of these routes.
//
// - Never stops the public API: without ADMIN_TOKEN it does not start, and any startup error is caught and logged.
// - Every /admin/api request needs "Authorization: Bearer <ADMIN_TOKEN>" (constant-time compare). The token is a
//   header, never a cookie, so a browser never sends it on its own (no CSRF). No CORS headers are sent.
// - Host must be localhost/127.0.0.1 on the tunnel port (DNS rebinding); a foreign Origin is refused.
// - Logging: no request lines (search terms may be emails); one audit line per write with action + id only;
//   the Authorization header is redacted in every log line.
// ---------------------------------------------------------------------------------------------------------------

const MIN_TOKEN_LENGTH = 32;
const TUNNEL_PORT = Number(process.env.ADMIN_TUNNEL_PORT ?? 3101);
const ALLOWED_HOSTS = new Set([`localhost:${TUNNEL_PORT}`, `127.0.0.1:${TUNNEL_PORT}`]);
const ALLOWED_ORIGINS = new Set([...ALLOWED_HOSTS].map((h) => `http://${h}`));
const CATEGORIES = ["feedback", "feature", "question"];
const STATUSES = ["open", "answered", "closed"];
const VISIBILITIES = ["pending", "published", "rejected"];
const ANSWER_MAX = 8000;
const REPLY_MAX = 2000; // same as the public reply limit (feedback_comments CHECK)

const SECURITY_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy":
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
};

const digest = (s: string): Buffer => createHash("sha256").update(s).digest();

function sqlState(err: unknown): string {
  return typeof err === "object" && err !== null && "code" in err ? String((err as { code: unknown }).code) : "unknown";
}

function parseId(raw: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(raw)) return null;
  const id = Number(raw);
  return id <= 2147483647 ? id : null;
}

function clean(s: string): string {
  return s
    .replace(/\r\n?/g, "\n")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

function loadStatic(): Record<string, { type: string; body: string }> {
  // backend/admin-static, next to dist/ (prod) and src/ (dev): ../../admin-static from dist|src/950-admin.
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), "../../admin-static");
  const read = (f: string) => readFileSync(resolve(dir, f), "utf8");
  return {
    "/admin": { type: "text/html; charset=utf-8", body: read("admin.html") },
    "/admin/admin.js": { type: "text/javascript; charset=utf-8", body: read("admin.js") },
    "/admin/admin.css": { type: "text/css; charset=utf-8", body: read("admin.css") },
  };
}

async function buildAdmin(token: string): Promise<FastifyInstance> {
  const tokenDigest = digest(token);
  const files = loadStatic();

  const app = Fastify({
    // info level so the audit lines are written; request lines are off (disableRequestLogging).
    logger: {
      level: "info",
      base: { instance: "admin" },
      redact: { paths: ["req.headers.authorization", "headers.authorization", "authorization"], censor: "[redacted]" },
    },
    disableRequestLogging: true,
    bodyLimit: 16 * 1024,
  });

  await app.register(rateLimit, { max: 60, timeWindow: "1 minute" });

  app.addHook("onSend", async (_request, reply, payload) => {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) reply.header(k, v);
    return payload;
  });

  app.addHook("onRequest", async (request, reply) => {
    if (!ALLOWED_HOSTS.has(String(request.headers.host ?? ""))) {
      return reply.code(403).send({ error: "forbidden_host" });
    }
    const origin = request.headers.origin;
    if (origin !== undefined && !ALLOWED_ORIGINS.has(origin)) {
      return reply.code(403).send({ error: "forbidden_origin" });
    }
    if (request.url.startsWith("/admin/api/")) {
      const header = request.headers.authorization ?? "";
      const given = header.startsWith("Bearer ") ? header.slice(7) : "";
      if (!timingSafeEqual(digest(given), tokenDigest)) {
        request.log.warn({ admin: "auth_failed" }, "admin auth failed");
        return reply.code(401).send({ error: "unauthorized" });
      }
    }
  });

  app.setErrorHandler((err: { statusCode?: number; message?: string }, request, reply) => {
    const status = typeof err.statusCode === "number" && err.statusCode < 500 ? err.statusCode : 500;
    if (status >= 500) request.log.error({ code: sqlState(err) }, "admin request failed");
    // 4xx messages from Fastify name fields, never values.
    return reply.code(status).send({ error: status >= 500 ? "internal error" : (err.message ?? "bad request") });
  });

  const audit = (action: string, id: number): void => app.log.info({ admin: action, id }, "admin action");
  const notFound = (reply: FastifyReply) => reply.code(404).send({ error: "not_found" });

  // --- static page -----------------------------------------------------------------------------------------
  app.get("/", async (_request, reply) => reply.redirect("/admin"));
  for (const [path, file] of Object.entries(files)) {
    app.get(path, async (_request, reply) => reply.type(file.type).send(file.body));
  }

  // --- API ---------------------------------------------------------------------------------------------------
  app.get<{ Querystring: repo.AdminListQuery }>(
    "/admin/api/tickets",
    {
      schema: {
        querystring: {
          type: "object",
          properties: {
            q: { type: "string", maxLength: 200 },
            visibility: { type: "string", enum: VISIBILITIES },
            status: { type: "string", enum: STATUSES },
            category: { type: "string", enum: CATEGORIES },
            pending_replies: { type: "boolean" },
            edit_pending: { type: "boolean" },
            visitor: { type: "integer", minimum: 1 },
            page: { type: "integer", minimum: 1, maximum: 100, default: 1 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request) => repo.listTickets(request.query),
  );

  app.get<{ Params: { id: string } }>("/admin/api/tickets/:id", async (request, reply) => {
    const id = parseId(request.params.id);
    const ticket = id === null ? null : await repo.getTicket(id);
    return ticket ?? notFound(reply);
  });

  const simple: [string, (id: number) => Promise<boolean>][] = [
    ["reject", repo.reject],
    ["close", repo.close],
  ];

  // 24: tombstones (deleted by their author) are never reopened.
  app.post<{ Params: { id: string } }>("/admin/api/tickets/:id/reopen", async (request, reply) => {
    const id = parseId(request.params.id);
    if (id === null) return notFound(reply);
    if (!(await repo.reopen(id))) {
      return (await repo.isTombstone(id)) ? reply.code(409).send({ error: "deleted_by_author" }) : notFound(reply);
    }
    audit("reopen", id);
    return { status: "ok" };
  });

  // 24: owner edit drafts (approve replaces the live text and sets edited_at; reject drops the draft).
  const editActions: [string, (id: number, submittedAt: string) => Promise<boolean>][] = [
    ["tickets/:id/approve-edit", repo.approveTicketEdit],
    ["tickets/:id/reject-edit", repo.rejectTicketEdit],
    ["comments/:id/approve-edit", repo.approveCommentEdit],
    ["comments/:id/reject-edit", repo.rejectCommentEdit],
  ];
  for (const [path, fn] of editActions) {
    const action = path.replace(/\/:id\//, "_").replace("-", "_").replace("tickets", "ticket").replace("comments", "comment");
    app.post<{ Params: { id: string }; Body: { submitted_at: string } }>(
      `/admin/api/${path}`,
      {
        schema: {
          body: {
            type: "object",
            required: ["submitted_at"],
            properties: { submitted_at: { type: "string", maxLength: 40 } },
            additionalProperties: false,
          },
        },
      },
      async (request, reply) => {
        const id = parseId(request.params.id);
        if (id === null) return notFound(reply);
        // Exactly the ISO form the admin API returns (Date#toISOString), so the DB cast can't fail.
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(request.body.submitted_at)) {
          return reply.code(400).send({ error: "invalid_submitted_at" });
        }
        if (!(await fn(id, request.body.submitted_at))) {
          const kind = path.startsWith("tickets") ? "ticket" : "comment";
          // A draft exists but isn't the one the admin reviewed → reload and review again.
          return reply.code(409).send({ error: (await repo.hasDraft(kind, id)) ? "draft_changed" : "no_pending_edit" });
        }
        audit(action, id);
        return { status: "ok" };
      },
    );
  }

  // 24: revoke all sessions of a visitor (abuse). The admin never sees passwords, recovery IDs or tokens.
  app.post<{ Params: { vid: string } }>("/admin/api/visitors/:vid/revoke", async (request, reply) => {
    const vid = parseId(request.params.vid);
    const n = vid === null ? null : await repo.revokeVisitorSessions(vid);
    if (n === null || vid === null) return notFound(reply);
    audit("visitor_revoke", vid);
    return { status: "ok", revoked: n };
  });
  for (const [action, fn] of simple) {
    app.post<{ Params: { id: string } }>(`/admin/api/tickets/:id/${action}`, async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null || !(await fn(id))) return notFound(reply);
      audit(action, id);
      return { status: "ok" };
    });
  }

  // Only tickets with consent = true can be published.
  app.post<{ Params: { id: string } }>("/admin/api/tickets/:id/approve", async (request, reply) => {
    const id = parseId(request.params.id);
    if (id === null) return notFound(reply);
    if (!(await repo.approve(id))) {
      return (await repo.exists(id)) ? reply.code(409).send({ error: "no_consent" }) : notFound(reply);
    }
    audit("approve", id);
    return { status: "ok" };
  });

  app.put<{ Params: { id: string }; Body: { answer: string } }>(
    "/admin/api/tickets/:id/answer",
    {
      schema: {
        body: {
          type: "object",
          required: ["answer"],
          properties: { answer: { type: "string", maxLength: ANSWER_MAX } },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const id = parseId(request.params.id);
      const answer = clean(request.body.answer);
      if (id === null) return notFound(reply);
      if (answer.length === 0) return reply.code(400).send({ error: "empty_answer" });
      if (!(await repo.setAnswer(id, answer))) return notFound(reply);
      audit("answer", id);
      return { status: "ok" };
    },
  );

  app.delete<{ Params: { id: string } }>("/admin/api/tickets/:id/answer", async (request, reply) => {
    const id = parseId(request.params.id);
    if (id === null || !(await repo.removeAnswer(id))) return notFound(reply);
    audit("remove_answer", id);
    return { status: "ok" };
  });

  // Permanent delete: the body must repeat the id (the page asks you to type it).
  app.delete<{ Params: { id: string }; Body: { confirmId: number } }>(
    "/admin/api/tickets/:id",
    {
      schema: {
        body: {
          type: "object",
          required: ["confirmId"],
          properties: { confirmId: { type: "integer" } },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) return notFound(reply);
      if (request.body.confirmId !== id) return reply.code(400).send({ error: "confirm_mismatch" });
      if (!(await repo.deleteTicket(id))) return notFound(reply);
      audit("delete", id);
      return { status: "ok" };
    },
  );

  // --- 23: clear an unsuitable display name (content stays) -----------------------------------------------------
  app.post<{ Params: { id: string } }>("/admin/api/tickets/:id/clear-name", async (request, reply) => {
    const id = parseId(request.params.id);
    if (id === null || !(await repo.clearTicketName(id))) return notFound(reply);
    audit("ticket_clear_name", id);
    return { status: "ok" };
  });
  app.post<{ Params: { cid: string } }>("/admin/api/comments/:cid/clear-name", async (request, reply) => {
    const cid = parseId(request.params.cid);
    if (cid === null || !(await repo.clearCommentName(cid))) return notFound(reply);
    audit("comment_clear_name", cid);
    return { status: "ok" };
  });

  // --- 22: replies -------------------------------------------------------------------------------------------
  const replyBody = {
    type: "object",
    required: ["message"],
    properties: { message: { type: "string", maxLength: REPLY_MAX } },
    additionalProperties: false,
  } as const;

  app.get<{ Params: { id: string } }>("/admin/api/tickets/:id/comments", async (request, reply) => {
    const id = parseId(request.params.id);
    if (id === null || !(await repo.exists(id))) return notFound(reply);
    return { comments: await repo.listComments(id) };
  });

  // Admin reply: published immediately, marked as OpenInvoiceXML on the public page.
  app.post<{ Params: { id: string }; Body: { message: string } }>(
    "/admin/api/tickets/:id/comments",
    { schema: { body: replyBody } },
    async (request, reply) => {
      const id = parseId(request.params.id);
      const message = clean(request.body.message);
      if (id === null) return notFound(reply);
      if (message.length < 2) return reply.code(400).send({ error: "too_short" });
      const cid = await repo.addAdminComment(id, message);
      if (cid === null) return notFound(reply);
      audit("comment_add", cid);
      return { status: "ok", id: cid };
    },
  );

  app.put<{ Params: { cid: string }; Body: { message: string } }>(
    "/admin/api/comments/:cid",
    { schema: { body: replyBody } },
    async (request, reply) => {
      const cid = parseId(request.params.cid);
      const message = clean(request.body.message);
      if (cid === null) return notFound(reply);
      if (message.length < 2) return reply.code(400).send({ error: "too_short" });
      if (!(await repo.editAdminComment(cid, message))) {
        const author = await repo.commentAuthor(cid);
        return author === null ? notFound(reply) : reply.code(403).send({ error: "not_own_reply" });
      }
      audit("comment_edit", cid);
      return { status: "ok" };
    },
  );

  app.post<{ Params: { cid: string } }>("/admin/api/comments/:cid/approve", async (request, reply) => {
    const cid = parseId(request.params.cid);
    if (cid === null) return notFound(reply);
    if (!(await repo.approveComment(cid))) {
      const author = await repo.commentAuthor(cid);
      if (author === null) return notFound(reply);
      if (author === "admin") return reply.code(409).send({ error: "admin_reply" });
      return reply.code(409).send({ error: (await repo.commentConsent(cid)) ? "conflict" : "no_consent" });
    }
    audit("comment_approve", cid);
    return { status: "ok" };
  });

  app.post<{ Params: { cid: string } }>("/admin/api/comments/:cid/reject", async (request, reply) => {
    const cid = parseId(request.params.cid);
    if (cid === null) return notFound(reply);
    if (!(await repo.rejectComment(cid))) {
      return (await repo.commentAuthor(cid)) === null ? notFound(reply) : reply.code(409).send({ error: "admin_reply" });
    }
    audit("comment_reject", cid);
    return { status: "ok" };
  });

  app.delete<{ Params: { cid: string }; Body: { confirmId: number } }>(
    "/admin/api/comments/:cid",
    {
      schema: {
        body: {
          type: "object",
          required: ["confirmId"],
          properties: { confirmId: { type: "integer" } },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const cid = parseId(request.params.cid);
      if (cid === null) return notFound(reply);
      if (request.body.confirmId !== cid) return reply.code(400).send({ error: "confirm_mismatch" });
      if (!(await repo.deleteComment(cid))) return notFound(reply);
      audit("comment_delete", cid);
      return { status: "ok" };
    },
  );

  return app;
}

/**
 * Starts the admin listener if ADMIN_TOKEN is set. Never throws: a missing token or any startup error is logged
 * (without the token) and the public API keeps running.
 */
export async function startAdmin(log: FastifyBaseLogger): Promise<FastifyInstance | null> {
  const token = process.env.ADMIN_TOKEN ?? "";
  if (token.length < MIN_TOKEN_LENGTH) {
    log.info(`admin listener disabled: ADMIN_TOKEN not set (at least ${MIN_TOKEN_LENGTH} characters)`);
    return null;
  }
  let app: FastifyInstance | null = null;
  try {
    app = await buildAdmin(token);
    const port = Number(process.env.ADMIN_PORT ?? 3001);
    await app.listen({ port, host: "0.0.0.0" });
    return app;
  } catch (err) {
    const message = err instanceof Error ? err.message.replaceAll(token, "[redacted]") : "unknown";
    log.error({ code: sqlState(err), message }, "admin listener failed to start; public API unaffected");
    await app?.close().catch(() => {});
    return null;
  }
}
