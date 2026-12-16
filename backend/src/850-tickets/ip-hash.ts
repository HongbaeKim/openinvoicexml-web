import { createHmac } from "node:crypto";
import { isIP } from "node:net";

// Rolling per-IP limit without storing raw IPs: HMAC-SHA256(TICKETS_IP_SECRET, normalised IP).
// No date in the input, so a client keeps the same hash across midnight and the 24 h window stays exact.

const MIN_SECRET_LENGTH = 32;

export function readIpSecret(): string {
  const secret = process.env.TICKETS_IP_SECRET ?? "";
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`TICKETS_IP_SECRET must be set (at least ${MIN_SECRET_LENGTH} characters)`);
  }
  return secret;
}

/** Expands an IPv6 address to its 8 groups (hex, no leading zeros). */
function ipv6Groups(address: string): string[] {
  let a = address;
  // An embedded IPv4 tail (e.g. 64:ff9b::1.2.3.4) counts as two groups.
  const v4 = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(a);
  if (v4) {
    const [b1, b2, b3, b4] = v4.slice(1).map(Number) as [number, number, number, number];
    a = a.slice(0, v4.index) + ((b1 << 8) | b2).toString(16) + ":" + ((b3 << 8) | b4).toString(16);
  }
  const [head = "", tail] = a.split("::");
  const h = head === "" ? [] : head.split(":");
  const t = tail === undefined || tail === "" ? [] : tail.split(":");
  const groups = tail === undefined ? h : [...h, ...Array<string>(8 - h.length - t.length).fill("0"), ...t];
  return groups.map((g) => parseInt(g, 16).toString(16));
}

/**
 * IPv4-mapped IPv6 (::ffff:1.2.3.4) → 1.2.3.4; other IPv6 → its /64 prefix in canonical lower case (one connection
 * usually owns a whole /64); IPv4 unchanged.
 */
export function normaliseIp(ip: string): string {
  const a = ip.trim().toLowerCase().replace(/%.*$/, "");
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(a);
  if (mapped?.[1]) return mapped[1];
  if (isIP(a) === 6) return `${ipv6Groups(a).slice(0, 4).join(":")}::/64`;
  return a;
}

/**
 * Tickets: hashIp(ip, secret). Replies (22): hashIp(ip, secret, "comment") = HMAC of "comment:" + IP, so reply
 * submissions get their own per-IP counter in the same ticket_submissions table and never match a ticket hash.
 */
export function hashIp(ip: string, secret: string, scope?: string): Buffer {
  const data = scope ? `${scope}:${normaliseIp(ip)}` : normaliseIp(ip);
  return createHmac("sha256", secret).update(data).digest();
}
