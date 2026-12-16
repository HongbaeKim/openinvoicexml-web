// 23: optional public display name (nickname) for tickets and replies. Self-chosen, not verified. Shared by the
// ticket and reply routes. Empty → NULL, which the frontend shows as "Anonym" / "Anonymous".

export const DISPLAY_NAME_MAX = 30;

export type DisplayNameResult =
  | { ok: true; value: string | null }
  | { ok: false; error: "invalid_name" | "reserved_name" };

// Control characters, zero-width characters and bidi overrides: removed before anything else.
const INVISIBLE = /[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁠-⁤⁦-⁩﻿]/g;
// Letters and digits of any script (with accents), space and . - _ '
const ALLOWED = /^[\p{L}\p{M}\p{N} .\-_']+$/u;

// Common look-alikes, mapped before the reserved check: digits and Cyrillic/Greek letters that look Latin.
const CONFUSABLES: Record<string, string> = {
  "0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t",
  "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x", "у": "y", "і": "i", "ј": "j", "ѕ": "s",
  "ο": "o", "ι": "i", "ν": "v", "κ": "k", "α": "a", "ε": "e", "ρ": "p",
};

// Kept small on purpose: protect the brand and the official admin role, not every nickname.
// Brand: blocked anywhere in the name ("OpenInvoiceXML Support", "0pen Invoice XML").
const RESERVED_CONTAINS = ["openinvoice", "invoicexml"];
// Official roles: blocked only as the WHOLE name ("Admin", "Moderator"), so "SysAdmin" or "ITSupport" stay allowed.
const RESERVED_EQUALS = new Set([
  "admin", "administrator", "administration", "moderator", "moderation", "mod",
  "official", "offiziell", "staff", "team", "oix", "oixadmin", "oixteam",
]);
// Typing the fallback label is stored as "no name" (it would look the same anyway).
const ANONYMOUS = new Set(["anonym", "anonymous"]);

/** Lower case, look-alikes mapped, accents and everything but letters/digits removed. */
function skeleton(name: string): string {
  return [...name.toLowerCase()]
    .map((ch) => CONFUSABLES[ch] ?? ch)
    .join("")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

export function normaliseDisplayName(input: unknown): DisplayNameResult {
  if (input === undefined || input === null) return { ok: true, value: null };
  if (typeof input !== "string") return { ok: false, error: "invalid_name" };
  const name = input.normalize("NFKC").replace(INVISIBLE, "").replace(/\s+/gu, " ").trim();
  if (name === "") return { ok: true, value: null };
  if ([...name].length > DISPLAY_NAME_MAX || !ALLOWED.test(name)) return { ok: false, error: "invalid_name" };
  const sk = skeleton(name);
  if (sk === "") return { ok: false, error: "invalid_name" }; // only punctuation, e.g. "..."
  if (ANONYMOUS.has(sk)) return { ok: true, value: null };
  if (RESERVED_EQUALS.has(sk) || RESERVED_CONTAINS.some((r) => sk.includes(r))) {
    return { ok: false, error: "reserved_name" };
  }
  return { ok: true, value: name };
}
