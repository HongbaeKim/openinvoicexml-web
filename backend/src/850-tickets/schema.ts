export const CATEGORIES = ["feedback", "feature", "question"] as const;
export const STATUSES = ["open", "answered", "closed"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Status = (typeof STATUSES)[number];

export const TITLE_MIN = 5;
export const TITLE_MAX = 150;
export const MESSAGE_MIN = 20;
export const MESSAGE_MAX = 4000;
export const PAGE_SIZE = 20;
export const MAX_PAGE = 50; // offset is at most (MAX_PAGE - 1) * PAGE_SIZE = 980
export const BODY_LIMIT = 16 * 1024; // no attachments: JSON text only

export const createBodySchema = {
  type: "object",
  required: ["title", "category", "message", "email", "consent"],
  properties: {
    title: { type: "string", maxLength: TITLE_MAX },
    category: { type: "string", enum: CATEGORIES },
    message: { type: "string", maxLength: MESSAGE_MAX },
    email: { type: "string", minLength: 3, maxLength: 320 },
    consent: { type: "boolean" },
    // 23: optional, normalised and checked in display-name.ts (raw 60: invisible characters are removed first).
    display_name: { type: "string", maxLength: 60 },
    // 24: only without a valid session (first post / signed out): creates the visitor identity.
    password: { type: "string", maxLength: 200 },
    remember: { type: "boolean" },
    // Honeypot: real visitors never fill this (hidden via CSS). Bots that fill every field trip it.
    website: { type: "string", maxLength: 200 },
  },
  additionalProperties: false,
} as const;

export interface CreateTicketBody {
  title: string;
  category: Category;
  message: string;
  email: string;
  consent: boolean;
  display_name?: string;
  password?: string;
  remember?: boolean;
  website?: string;
}

export const listQuerySchema = {
  type: "object",
  properties: {
    q: { type: "string", maxLength: 100 },
    category: { type: "string", enum: CATEGORIES },
    status: { type: "string", enum: STATUSES },
    page: { type: "integer", minimum: 1, maximum: MAX_PAGE, default: 1 },
  },
  additionalProperties: false,
} as const;

export interface ListQuery {
  q?: string;
  category?: Category;
  status?: Status;
  page: number;
}

// 22: community replies. Flat, oldest first, moderated (public) or published at once (admin, private admin page).
export const COMMENT_MIN = 2;
export const COMMENT_MAX = 2000;
export const COMMENT_PAGE_SIZE = 100;
export const COMMENT_MAX_PAGE = 100; // up to 10,000 replies per ticket reachable with "Load more"

export const createCommentBodySchema = {
  type: "object",
  required: ["message", "email", "consent"],
  properties: {
    message: { type: "string", maxLength: COMMENT_MAX },
    email: { type: "string", minLength: 3, maxLength: 320 },
    consent: { type: "boolean" },
    display_name: { type: "string", maxLength: 60 }, // 23
    password: { type: "string", maxLength: 200 }, // 24
    remember: { type: "boolean" }, // 24
    website: { type: "string", maxLength: 200 }, // honeypot
  },
  additionalProperties: false,
} as const;

export interface CreateCommentBody {
  message: string;
  email: string;
  consent: boolean;
  display_name?: string;
  password?: string;
  remember?: boolean;
  website?: string;
}

export const commentPageQuerySchema = {
  type: "object",
  properties: { page: { type: "integer", minimum: 1, maximum: COMMENT_MAX_PAGE, default: 1 } },
  additionalProperties: false,
} as const;
