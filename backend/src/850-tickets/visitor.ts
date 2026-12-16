import { createHash, createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { PoolClient } from "pg";
import { pool } from "../800-beta/db.js";
import { readIpSecret } from "./ip-hash.js";

// ---------------------------------------------------------------------------------------------------------------
// 24: private visitor identity (one management password + a recovery ID) and server-side sessions.
// Node built-ins only. Secrets are stored ONLY as hashes:
//   password    → scrypt (N=2^15, r=8, p=1, 64-byte key, unique 16-byte salt)
//   recovery ID → SHA-256 (100 random bits, used for lookup)
//   session     → SHA-256 of a 32-byte random token; the token itself lives only in the HttpOnly cookie
// Nothing here is ever logged or returned in a public response.
// ---------------------------------------------------------------------------------------------------------------

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;
const SCRYPT_N = 32768;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 64 * 1024 * 1024; // one run needs 128*N*r = 32 MiB

// --- scrypt with bounded concurrency AND a bounded waiting queue (backend memory cap: 512 MB) -------------------
const SCRYPT_MAX_ACTIVE = 2;
const SCRYPT_MAX_QUEUE = 8;
const SCRYPT_MAX_WAIT_MS = 5000;
let scryptActive = 0;
const scryptQueue: Array<() => void> = [];

export class BusyError extends Error {}

async function withScryptSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (scryptActive >= SCRYPT_MAX_ACTIVE) {
    if (scryptQueue.length >= SCRYPT_MAX_QUEUE) throw new BusyError("scrypt queue full");
    await new Promise<void>((resolve, reject) => {
      const entry = (): void => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        const i = scryptQueue.indexOf(entry);
        if (i >= 0) scryptQueue.splice(i, 1);
        reject(new BusyError("scrypt wait timeout"));
      }, SCRYPT_MAX_WAIT_MS);
      scryptQueue.push(entry);
    });
    // The releasing caller handed its slot over (scryptActive was not decremented).
  } else {
    scryptActive += 1;
  }
  try {
    return await fn();
  } finally {
    const next = scryptQueue.shift();
    if (next) next(); // hand the slot to the next waiter
    else scryptActive -= 1;
  }
}

function scryptKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCb(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: SCRYPT_MAXMEM }, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await withScryptSlot(() => scryptKey(password, salt));
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

// A fixed, valid hash for unknown recovery IDs, so a miss costs the same time as a wrong password.
let dummyHash: Promise<string> | null = null;
const getDummyHash = (): Promise<string> => (dummyHash ??= hashPassword(randomBytes(24).toString("base64")));

/** Constant-time check. stored === null → verified against the dummy hash, always false. */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const hash = stored ?? (await getDummyHash());
  const parts = hash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[4] ?? "", "base64");
  const expected = Buffer.from(parts[5] ?? "", "base64");
  const key = await withScryptSlot(() => scryptKey(password, salt));
  return stored !== null && key.length === expected.length && timingSafeEqual(key, expected);
}

// --- recovery ID ------------------------------------------------------------------------------------------------
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford base32: no I, L, O, U

/** 20 random base32 characters (100 bits), shown as OIX-XXXXX-XXXXX-XXXXX-XXXXX. */
export function newRecoveryId(): string {
  const chars = [...randomBytes(20)].map((b) => ALPHABET[b & 31]).join("");
  return `OIX-${chars.slice(0, 5)}-${chars.slice(5, 10)}-${chars.slice(10, 15)}-${chars.slice(15, 20)}`;
}

/** Upper case, spaces/dashes and the "OIX" prefix removed, look-alikes mapped. null if not 20 valid characters. */
export function normaliseRecoveryId(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 64) return null;
  let s = input.toUpperCase().replace(/[\s-]/g, "");
  if (s.startsWith("OIX")) s = s.slice(3);
  s = s.replace(/O/g, "0").replace(/[IL]/g, "1").replace(/U/g, "V");
  return /^[0-9A-HJKMNP-TV-Z]{20}$/.test(s) ? s : null;
}

export const recoveryIdHash = (normalised: string): Buffer =>
  createHash("sha256").update(`oix-recovery:${normalised}`).digest();

// --- session tokens and cookie ----------------------------------------------------------------------------------
export const SESSION_COOKIE = "oix_session";
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const REMEMBER_IDLE = "1 year"; // 24b: remembered = one year from sign-in (idle = absolute)
const REMEMBER_ABSOLUTE = "1 year";
const SHORT_IDLE = "12 hours";
const SHORT_ABSOLUTE = "24 hours";

export const newSessionToken = (): string => randomBytes(32).toString("base64url");
export const tokenHash = (token: string): Buffer => createHash("sha256").update(token).digest();

export function readSessionToken(request: FastifyRequest): string | null {
  const header = request.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) {
      const value = rest.join("=");
      return TOKEN_RE.test(value) ? value : null;
    }
  }
  return null;
}

/** remember → persistent cookie until the idle expiry; otherwise a browser-session cookie (no Max-Age). */
export function setSessionCookie(reply: FastifyReply, token: string, remember: boolean, maxAgeSec: number): void {
  const base = `${SESSION_COOKIE}=${token}; Path=/api/tickets; HttpOnly; Secure; SameSite=Strict`;
  reply.header("Set-Cookie", remember ? `${base}; Max-Age=${Math.max(0, Math.floor(maxAgeSec))}` : base);
}

export function clearSessionCookie(reply: FastifyReply): void {
  reply.header("Set-Cookie", `${SESSION_COOKIE}=; Path=/api/tickets; HttpOnly; Secure; SameSite=Strict; Max-Age=0`);
}

export interface Session {
  id: number;
  visitorId: number;
  remember: boolean;
  idleExpiresAt: Date;
  absoluteExpiresAt: Date;
}

/** Inserts a session (inside the caller's transaction) and returns its token. */
export async function createSession(client: PoolClient, visitorId: number, remember: boolean) {
  const token = newSessionToken();
  const idle = remember ? REMEMBER_IDLE : SHORT_IDLE;
  const absolute = remember ? REMEMBER_ABSOLUTE : SHORT_ABSOLUTE;
  const r = await client.query<{ idle_expires_at: Date }>(
    `INSERT INTO feedback_sessions (visitor_id, token_hash, remember, idle_expires_at, absolute_expires_at)
     VALUES ($1, $2, $3, now() + $4::interval, now() + $5::interval) RETURNING idle_expires_at`,
    [visitorId, tokenHash(token), remember, idle, absolute],
  );
  const idleAt = r.rows[0]?.idle_expires_at ?? new Date();
  return { token, remember, maxAgeSec: (idleAt.getTime() - Date.now()) / 1000 };
}

/**
 * The session of this request, enforced in the DATABASE (revocation, idle and absolute expiry), renewed atomically.
 * A cookie that doesn't match a valid session is cleared. Never throws on a bad cookie.
 */
export async function readSession(request: FastifyRequest, reply: FastifyReply): Promise<Session | null> {
  const token = readSessionToken(request);
  if (token === null) return null;
  const r = await pool.query<{
    id: number;
    visitor_id: number;
    remember: boolean;
    idle_expires_at: Date;
    absolute_expires_at: Date;
  }>(
    `UPDATE feedback_sessions SET last_used_at = now(),
            idle_expires_at = LEAST(now() + CASE WHEN remember THEN $2::interval ELSE $3::interval END, absolute_expires_at)
      WHERE token_hash = $1 AND revoked_at IS NULL AND idle_expires_at > now() AND absolute_expires_at > now()
      RETURNING id, visitor_id, remember, idle_expires_at, absolute_expires_at`,
    [tokenHash(token), REMEMBER_IDLE, SHORT_IDLE],
  );
  const row = r.rows[0];
  if (!row) {
    clearSessionCookie(reply);
    return null;
  }
  await pool.query("UPDATE feedback_visitors SET last_seen_at = now() WHERE id = $1", [row.visitor_id]);
  setSessionCookie(reply, token, row.remember, (row.idle_expires_at.getTime() - Date.now()) / 1000);
  return {
    id: row.id,
    visitorId: row.visitor_id,
    remember: row.remember,
    idleExpiresAt: row.idle_expires_at,
    absoluteExpiresAt: row.absolute_expires_at,
  };
}

/** Re-checks the session inside an owner transaction (FOR SHARE: a parallel revocation waits or wins). */
export async function lockSession(client: PoolClient, sessionId: number): Promise<number | null> {
  const r = await client.query<{ visitor_id: number }>(
    `SELECT visitor_id FROM feedback_sessions
      WHERE id = $1 AND revoked_at IS NULL AND idle_expires_at > now() AND absolute_expires_at > now() FOR SHARE`,
    [sessionId],
  );
  return r.rows[0]?.visitor_id ?? null;
}

// --- request guards ---------------------------------------------------------------------------------------------
/** CSRF: every cookie-using endpoint requires the site's exact Origin (SameSite=Strict + JSON preflight on top). */
export function siteOriginOk(request: FastifyRequest): boolean {
  const allowed = process.env.ALLOWED_ORIGIN;
  return typeof allowed === "string" && allowed !== "" && request.headers.origin === allowed;
}

/** Private answers: never stored by the browser, Cloudflare or any other cache. */
export function privateNoStore(reply: FastifyReply): FastifyReply {
  return reply.header("Cache-Control", "private, no-store").header("Vary", "Cookie, Origin");
}

/** HMAC key for the existing ticket_submissions rate-limit log (never a raw value). */
export const rateKey = (scope: string, value: string): Buffer =>
  createHmac("sha256", readIpSecret()).update(`${scope}:${value}`).digest();
