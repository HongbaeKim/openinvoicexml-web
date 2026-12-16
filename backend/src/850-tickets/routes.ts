import type { FastifyInstance, FastifyPluginAsync, FastifyReply } from "fastify";
import { EMAIL_RE } from "../000-core/validation.js";
import { normaliseDisplayName } from "./display-name.js";
import { hashIp, normaliseIp, readIpSecret } from "./ip-hash.js";
import {
  BusyError,
  PASSWORD_MAX,
  PASSWORD_MIN,
  hashPassword,
  newRecoveryId,
  normaliseRecoveryId,
  privateNoStore,
  rateKey,
  readSession,
  readSessionToken,
  recoveryIdHash,
  setSessionCookie,
  siteOriginOk,
} from "./visitor.js";
import type { FastifyRequest } from "fastify";
import { COMMENT_LIMIT_MESSAGES, IDENTITY_LIMIT_MESSAGE, LIMIT_MESSAGES } from "./messages.js";
import {
  createComment,
  createTicket,
  getPublicTicket,
  isPublicTicket,
  listPublicComments,
  listPublicTickets,
  type NewSession,
  type Owner,
} from "./repository.js";
import {
  BODY_LIMIT,
  COMMENT_MIN,
  COMMENT_PAGE_SIZE,
  MESSAGE_MIN,
  PAGE_SIZE,
  TITLE_MIN,
  commentPageQuerySchema,
  createBodySchema,
  createCommentBodySchema,
  listQuerySchema,
  type CreateCommentBody,
  type CreateTicketBody,
  type ListQuery,
} from "./schema.js";

// Logging: logLevel "warn" drops Fastify's automatic request/response lines for these routes (they contain the URL
// with the search term and the client IP). Errors are logged as their SQLSTATE code only: pg error details can
// contain column values. request.body, email, title, message and q are never passed to the logger.
const LOG_LEVEL = "warn";
const NOT_FOUND = { error: "not_found" } as const;

/** Trims, normalises line breaks and removes control characters except line breaks and tabs. */
function clean(s: string): string {
  return s
    .replace(/\r\n?/g, "\n")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

function sqlState(err: unknown): string {
  return typeof err === "object" && err !== null && "code" in err ? String((err as { code: unknown }).code) : "unknown";
}

function parseTicketId(raw: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(raw)) return null;
  const id = Number(raw);
  return id <= 2147483647 ? id : null;
}

type OwnerResolution =
  | { ok: true; owner: Owner; recoveryId: string | null }
  | { ok: false; status: number; error: string };

/**
 * 24: the owner of a new post. Valid session → that visitor (no password). No session → the password creates a new
 * visitor identity (hashed here, BEFORE the DB transaction). A cookie that no longer matches a valid session →
 * 401 session_expired, so a signed-out visitor is never given a second identity silently.
 */
async function resolveOwner(
  request: FastifyRequest,
  reply: FastifyReply,
  password: unknown,
  remember: unknown,
): Promise<OwnerResolution> {
  const hadCookie = readSessionToken(request) !== null;
  const session = await readSession(request, reply);
  if (session) return { ok: true, owner: { visitorId: session.visitorId }, recoveryId: null };
  if (typeof password !== "string" || password === "") {
    return hadCookie
      ? { ok: false, status: 401, error: "session_expired" }
      : { ok: false, status: 400, error: "password_required" };
  }
  if ([...password].length < PASSWORD_MIN || [...password].length > PASSWORD_MAX) {
    return { ok: false, status: 400, error: "password_invalid" };
  }
  const recoveryId = newRecoveryId();
  let passwordHash: string;
  try {
    passwordHash = await hashPassword(password);
  } catch (err) {
    if (err instanceof BusyError) return { ok: false, status: 503, error: "busy" };
    throw err;
  }
  return {
    ok: true,
    recoveryId,
    owner: {
      create: {
        recoveryIdHash: recoveryIdHash(normaliseRecoveryId(recoveryId)!),
        passwordHash,
        remember: remember === true,
        identityKey: rateKey("identity", normaliseIp(request.ip)),
      },
    },
  };
}

function applyNewSession(reply: FastifyReply, session: NewSession | null): void {
  if (session) setSessionCookie(reply, session.token, session.remember, session.maxAgeSec);
}

const identityLimited = (reply: FastifyReply, retryAfterSec: number) =>
  reply
    .code(429)
    .header("Retry-After", String(retryAfterSec))
    .send({ error: "rate_limited", limit: "identity_day", retryAfterSec, message: IDENTITY_LIMIT_MESSAGE });

function noStore(reply: FastifyReply): FastifyReply {
  return reply.header("Cache-Control", "no-store");
}

export const ticketRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  // The secret is checked at startup in index.ts (the backend refuses to start without it) and read here on use, so
  // registering the routes needs no environment (scripts/check-openapi.ts).

  app.post<{ Body: CreateTicketBody }>(
    "/api/tickets",
    { schema: { body: createBodySchema }, bodyLimit: BODY_LIMIT, logLevel: LOG_LEVEL },
    async (request, reply) => {
      privateNoStore(reply);
      if (!siteOriginOk(request)) return reply.code(403).send({ error: "forbidden_origin" });
      const { consent, website, category } = request.body;
      const title = clean(request.body.title);
      const message = clean(request.body.message);
      const email = request.body.email.trim();

      if (title.length < TITLE_MIN || message.length < MESSAGE_MIN) {
        return reply.code(400).send({ error: "too_short" });
      }
      if (consent !== true) {
        return reply.code(400).send({ error: "consent is required" });
      }
      if (!EMAIL_RE.test(email)) {
        return reply.code(400).send({ error: "invalid email" });
      }
      const name = normaliseDisplayName(request.body.display_name);
      if (!name.ok) return reply.code(400).send({ error: name.error });
      // Honeypot: same answer as a real submission, nothing stored, not counted.
      if (website) {
        return reply.code(201).send({ status: "pending" });
      }

      try {
        const resolved = await resolveOwner(request, reply, request.body.password, request.body.remember);
        if (!resolved.ok) return reply.code(resolved.status).send({ error: resolved.error });
        const result = await createTicket(
          { title, category, message, email, displayName: name.value },
          hashIp(request.ip, readIpSecret()),
          resolved.owner,
        );
        if (!result.ok && result.limit === "identity_day") return identityLimited(reply, result.retryAfterSec);
        if (!result.ok) {
          return reply
            .code(429)
            .header("Retry-After", String(result.retryAfterSec))
            .send({
              error: "rate_limited",
              limit: result.limit,
              retryAfterSec: result.retryAfterSec,
              message: LIMIT_MESSAGES[result.limit],
            });
        }
        // The new post ID is not returned. The recovery ID is returned ONCE, only when a new identity was created.
        applyNewSession(reply, result.session);
        return reply
          .code(201)
          .send(resolved.recoveryId ? { status: "pending", recovery_id: resolved.recoveryId } : { status: "pending" });
      } catch (err) {
        request.log.error({ route: "POST /api/tickets", code: sqlState(err) }, "ticket create failed");
        return reply.code(500).send({ error: "internal error" });
      }
    },
  );

  app.get<{ Querystring: ListQuery }>(
    "/api/tickets",
    { schema: { querystring: listQuerySchema }, logLevel: LOG_LEVEL },
    async (request, reply) => {
      try {
        const { items, total } = await listPublicTickets(request.query);
        return noStore(reply).send({ items, total, page: request.query.page, pageSize: PAGE_SIZE });
      } catch (err) {
        request.log.error({ route: "GET /api/tickets", code: sqlState(err) }, "ticket list failed");
        return noStore(reply).code(500).send({ error: "internal error" });
      }
    },
  );

  app.get<{ Params: { id: string } }>(
    "/api/tickets/:id",
    { logLevel: LOG_LEVEL },
    async (request, reply) => {
      // Pending, rejected and non-existent IDs all get the identical 404.
      const raw = request.params.id;
      const id = /^[1-9]\d{0,9}$/.test(raw) ? Number(raw) : NaN;
      if (!Number.isSafeInteger(id) || id > 2147483647) {
        return noStore(reply).code(404).send(NOT_FOUND);
      }
      try {
        const ticket = await getPublicTicket(id);
        if (!ticket) return noStore(reply).code(404).send(NOT_FOUND);
        return noStore(reply).send(ticket);
      } catch (err) {
        request.log.error({ route: "GET /api/tickets/:id", code: sqlState(err) }, "ticket read failed");
        return noStore(reply).code(500).send({ error: "internal error" });
      }
    },
  );

  // 22: published replies, page 2+ ("Load more"; page 1 is embedded in GET /api/tickets/:id). A ticket that is not
  // public gets the same 404 as the detail route.
  app.get<{ Params: { id: string }; Querystring: { page: number } }>(
    "/api/tickets/:id/comments",
    { schema: { querystring: commentPageQuerySchema }, logLevel: LOG_LEVEL },
    async (request, reply) => {
      const id = parseTicketId(request.params.id);
      if (id === null) return noStore(reply).code(404).send(NOT_FOUND);
      try {
        if (!(await isPublicTicket(id))) return noStore(reply).code(404).send(NOT_FOUND);
        const comments = await listPublicComments(id, request.query.page);
        return noStore(reply).send({ comments, page: request.query.page, pageSize: COMMENT_PAGE_SIZE });
      } catch (err) {
        request.log.error({ route: "GET /api/tickets/:id/comments", code: sqlState(err) }, "comment list failed");
        return noStore(reply).code(500).send({ error: "internal error" });
      }
    },
  );

  // 22: a public reply. Pending until approved in the private admin page; email private; consent required.
  app.post<{ Params: { id: string }; Body: CreateCommentBody }>(
    "/api/tickets/:id/comments",
    { schema: { body: createCommentBodySchema }, bodyLimit: BODY_LIMIT, logLevel: LOG_LEVEL },
    async (request, reply) => {
      privateNoStore(reply);
      if (!siteOriginOk(request)) return reply.code(403).send({ error: "forbidden_origin" });
      const id = parseTicketId(request.params.id);
      if (id === null) return reply.code(404).send(NOT_FOUND);
      const message = clean(request.body.message);
      const email = request.body.email.trim();
      if (message.length < COMMENT_MIN) return reply.code(400).send({ error: "too_short" });
      if (request.body.consent !== true) return reply.code(400).send({ error: "consent is required" });
      if (!EMAIL_RE.test(email)) return reply.code(400).send({ error: "invalid email" });
      const name = normaliseDisplayName(request.body.display_name);
      if (!name.ok) return reply.code(400).send({ error: name.error });
      if (request.body.website) return reply.code(201).send({ status: "pending" }); // honeypot

      try {
        const resolved = await resolveOwner(request, reply, request.body.password, request.body.remember);
        if (!resolved.ok) return reply.code(resolved.status).send({ error: resolved.error });
        const result = await createComment(
          id,
          { message, email, displayName: name.value },
          hashIp(request.ip, readIpSecret(), "comment"),
          resolved.owner,
        );
        if (result.ok) {
          applyNewSession(reply, result.session);
          return reply
            .code(201)
            .send(resolved.recoveryId ? { status: "pending", recovery_id: resolved.recoveryId } : { status: "pending" });
        }
        if (result.reason === "identity_limit") return identityLimited(reply, result.retryAfterSec);
        if (result.reason === "not_found") return reply.code(404).send(NOT_FOUND);
        if (result.reason === "closed") return reply.code(409).send({ error: "ticket_closed" });
        return reply
          .code(429)
          .header("Retry-After", String(result.retryAfterSec))
          .send({
            error: "rate_limited",
            limit: result.limit,
            retryAfterSec: result.retryAfterSec,
            message: COMMENT_LIMIT_MESSAGES[result.limit],
          });
      } catch (err) {
        request.log.error({ route: "POST /api/tickets/:id/comments", code: sqlState(err) }, "comment create failed");
        return reply.code(500).send({ error: "internal error" });
      }
    },
  );
};
