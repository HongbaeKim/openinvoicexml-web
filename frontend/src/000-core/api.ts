// Anything served from the production apex domain talks to the production API; everything else
// (localhost, 127.0.0.1, a LAN IP like x.x.x.x when accessing a remote dev box from another
// device — BIND_HOST=0.0.0.0 case, see .env.example) talks to that same host's backend port.
// This is deliberately not an allowlist of specific dev hostnames, since those vary by network.
//
// A build can override this with VITE_API_BASE ("" = same origin). The staging build sets it, because
// it is served from openinvoicexml.com:8443 and must not call the live API.
const API_BASE =
  import.meta.env.VITE_API_BASE !== undefined
    ? String(import.meta.env.VITE_API_BASE)
    : window.location.hostname === "openinvoicexml.com"
      ? "https://api.openinvoicexml.com"
      : `http://${window.location.hostname}:3000`;

// Read-only description of the endpoints below (Swagger UI, served by the backend).
export const API_DOCS_URL = `${API_BASE}/api/docs/`;

// Usage counters (15(8)): nginx answers these itself and writes only the date and the event name.
export type UsageEvent = "invoice_created" | "xml_downloaded" | "pdf_downloaded" | "invoice_validated";

/** Adds one to today's counter for this event. Fire and forget: never awaited, never throws, and sends nothing
 *  else (no body, no cookie, no referrer, no identifier). Sends nothing when the browser asks not to be tracked
 *  (Global Privacy Control or Do Not Track). */
export function countUsage(event: UsageEvent): void {
  try {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.globalPrivacyControl === true || nav.doNotTrack === "1") return;
    void fetch(`${API_BASE}/api/usage/${event}`, {
      method: "POST",
      mode: "no-cors",
      keepalive: true,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    }).catch(() => {});
  } catch {
    // statistics must never break the page
  }
}

export interface ApiResponse {
  status?: string;
  error?: string;
}

export interface BetaSignupPayload {
  name: string;
  email: string;
  consent: boolean;
  role: string;
  roleOther: string;
  message: string;
  wantsContact: boolean;
  website: string;
}

export type BetaSignupResponse = ApiResponse;

export async function submitBetaSignup(
  payload: BetaSignupPayload,
): Promise<{ ok: boolean; result: BetaSignupResponse }> {
  const res = await fetch(`${API_BASE}/api/beta`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = (await res.json().catch(() => ({}))) as BetaSignupResponse;
  return { ok: res.ok, result };
}

export interface DeveloperSignupPayload {
  name: string;
  email: string;
  consent: boolean;
  role: string;
  roleOther: string;
  whatToBuild: string;
  wantsContact: boolean;
  website: string;
}

export type DeveloperSignupResponse = ApiResponse;

export async function submitDeveloperSignup(
  payload: DeveloperSignupPayload,
): Promise<{ ok: boolean; result: DeveloperSignupResponse }> {
  const res = await fetch(`${API_BASE}/api/developer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = (await res.json().catch(() => ({}))) as DeveloperSignupResponse;
  return { ok: res.ok, result };
}

export type BytesPostResult =
  | { kind: "response"; status: number; body: unknown }
  | { kind: "network-error" };

/**
 * POSTs raw bytes exactly as given (no re-encoding) and returns the status + parsed JSON body.
 * Used for the invoice validation endpoints, where the server hashes the bytes it receives.
 */
export async function postBytes(
  path: string,
  bytes: Uint8Array<ArrayBuffer>,
  contentType: string,
  timeoutMs: number,
): Promise<BytesPostResult> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": contentType },
      body: bytes,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body: unknown = await res.json().catch(() => ({}));
    return { kind: "response", status: res.status, body };
  } catch {
    return { kind: "network-error" };
  }
}

// 20: public ticket system. Public reads never contain the email (the backend reads a view without it).
export type TicketCategory = "feedback" | "feature" | "question";
export type TicketStatus = "open" | "answered" | "closed";

export interface TicketListItem {
  id: number;
  title: string;
  category: TicketCategory;
  status: TicketStatus;
  published_at: string;
  answered: boolean;
  excerpt: string;
  reply_count: number;
  display_name: string | null; // 23: null = "Anonym" / "Anonymous"
  deleted: boolean; // 24: deleted by its author (others' replies kept)
}

export interface TicketList {
  items: TicketListItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Ticket {
  id: number;
  title: string;
  category: TicketCategory;
  message: string;
  status: TicketStatus;
  answer: string | null;
  answered_at: string | null;
  published_at: string;
  closed_at: string | null;
  reply_count: number;
  display_name: string | null;
  edited_at: string | null; // 24
  deleted: boolean; // 24
  comments: TicketComment[]; // first page, oldest first
}

/** 22: a published reply. No name, no email: "admin" replies are shown as OpenInvoiceXML. */
export interface TicketComment {
  id: number;
  author: "public" | "admin";
  message: string;
  created_at: string;
  display_name: string | null; // always null for admin replies
  edited_at: string | null; // 24
}

export interface NewCommentPayload {
  message: string;
  display_name: string;
  password?: string; // 24: only without a valid session
  remember?: boolean;
  email: string;
  consent: boolean;
  website: string;
}

export interface NewTicketPayload {
  display_name: string;
  password?: string; // 24: only without a valid session
  remember?: boolean;
  title: string;
  category: TicketCategory;
  message: string;
  email: string;
  consent: boolean;
  website: string;
}

export interface RateLimitBody {
  recovery_id?: string; // 24: returned once, when the first post created the visitor identity
  error: string; // "rate_limited" on 429
  limit: string;
  retryAfterSec: number;
  message?: { de?: string; en?: string };
}

export async function fetchTickets(params: URLSearchParams): Promise<TicketList> {
  const res = await fetch(`${API_BASE}/api/tickets?${params.toString()}`, { credentials: "omit" });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as TicketList;
}

/** null = not published (or does not exist): the API answers both with the same 404. */
export async function fetchTicket(id: number): Promise<Ticket | null> {
  const res = await fetch(`${API_BASE}/api/tickets/${id}`, { credentials: "omit" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as Ticket;
}

export async function submitTicket(
  payload: NewTicketPayload,
): Promise<{ status: number; body: Partial<RateLimitBody> & ApiResponse }> {
  const res = await fetch(`${API_BASE}/api/tickets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include", // 24: the HttpOnly session cookie (set on the first post, sent on later ones)
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => ({}))) as Partial<RateLimitBody> & ApiResponse;
  return { status: res.status, body };
}

/** 22: further pages of published replies ("Load more"); null = the ticket is not public (404). */
export async function fetchComments(ticketId: number, page: number): Promise<TicketComment[] | null> {
  const res = await fetch(`${API_BASE}/api/tickets/${ticketId}/comments?page=${page}`, { credentials: "omit" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(String(res.status));
  return ((await res.json()) as { comments: TicketComment[] }).comments;
}

export async function submitComment(
  ticketId: number,
  payload: NewCommentPayload,
): Promise<{ status: number; body: Partial<RateLimitBody> & ApiResponse }> {
  const res = await fetch(`${API_BASE}/api/tickets/${ticketId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include", // 24: the HttpOnly session cookie (set on the first post, sent on later ones)
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => ({}))) as Partial<RateLimitBody> & ApiResponse;
  return { status: res.status, body };
}

// ---------------------------------------------------------------------------------------------------------------
// 24: visitor identity and "my posts". All with credentials (the HttpOnly session cookie; JS never sees it).
// ---------------------------------------------------------------------------------------------------------------

export interface SessionState {
  signedIn: boolean;
  remember?: boolean;
  idleExpiresAt?: string;
  absoluteExpiresAt?: string;
}

export interface OwnTicket {
  id: number;
  title: string;
  message: string;
  category: TicketCategory;
  display_name: string | null;
  visibility: "pending" | "published" | "rejected";
  status: TicketStatus;
  created_at: string;
  edited_at: string | null;
  edit_pending: boolean;
  pending_title: string | null;
  pending_message: string | null;
  pending_display_name: string | null;
  answered: boolean;
}

export interface OwnReply {
  id: number;
  ticket_id: number;
  ticket_title: string;
  ticket_deleted: boolean;
  message: string;
  display_name: string | null;
  visibility: "pending" | "published" | "rejected";
  created_at: string;
  edited_at: string | null;
  edit_pending: boolean;
  pending_message: string | null;
  pending_display_name: string | null;
}

export interface OwnPage {
  tickets: OwnTicket[];
  comments: OwnReply[];
  totalTickets: number;
  totalComments: number;
  page: number;
  pageSize: number;
}

export type OwnerResult = { status: number; body: Record<string, unknown> };

/** Credentialed call to an ownership endpoint; never throws on HTTP errors (network errors do throw). */
export async function ownerCall(method: "GET" | "POST", path: string, body?: unknown): Promise<OwnerResult> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: "include",
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, body: data };
}

export const fetchSession = async (): Promise<SessionState> => {
  const r = await ownerCall("GET", "/api/tickets/session");
  return r.status === 200 ? (r.body as unknown as SessionState) : { signedIn: false };
};

export const fetchOwnMarks = async (ticketId: number): Promise<{ ticket: boolean; comments: number[] }> => {
  const r = await ownerCall("GET", `/api/tickets/${ticketId}/own`);
  return r.status === 200 ? (r.body as unknown as { ticket: boolean; comments: number[] }) : { ticket: false, comments: [] };
};
