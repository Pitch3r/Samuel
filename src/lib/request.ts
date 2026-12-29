import { createHash, randomBytes, randomInt } from "node:crypto";
import { siteSecret } from "@/lib/site-secret";

/** Every address in X-Forwarded-For, in order: whatever the visitor sent, then one from each proxy. */
export function forwardedChain(headers: Headers) {
  return (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * The visitor's IP address, for rate limiting. Each proxy in front of the app appends the
 * address it received the request from to X-Forwarded-For, so entries a visitor sends
 * themselves come first and can be faked, while the last ones were added by your own
 * proxies. TRUSTED_PROXY_HOPS (default 1) is how many proxies sit in front of the app;
 * the address that many places from the right is the visitor's.
 */
export function clientIp(headers: Headers) {
  const chain = forwardedChain(headers);
  if (chain.length) return chain[Math.max(0, chain.length - trustedProxyHops())]!;
  return headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * How the visitor's address was worked out, without revealing any address: one letter for each
 * address in X-Forwarded-For, the same letter for the same address, and the letter taken as the
 * visitor's. Some hosts list the visitor more than once, so the length alone does not say which
 * TRUSTED_PROXY_HOPS is right.
 */
export function describeProxies(headers: Headers) {
  const chain = forwardedChain(headers).slice(-26);
  const distinct = [...new Set(chain)];
  const letter = (ip: string) => String.fromCharCode(65 + distinct.indexOf(ip));
  const visitor = clientIp(headers);
  return { addresses: chain.map(letter).join(""), visitor: distinct.includes(visitor) ? letter(visitor) : null };
}

function trustedProxyHops() {
  const hops = Number(process.env.TRUSTED_PROXY_HOPS ?? 1);
  return Number.isInteger(hops) && hops >= 1 ? hops : 1;
}

/** Used only when the site has no secret of its own, so hashes can never be reversed with a known salt. */
const temporarySalt = randomBytes(32).toString("hex");

/** One-way hash so we can spot abuse without storing raw IP addresses. */
export function hashIp(ip: string) {
  const salt = siteSecret() ?? temporarySalt;
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Human-friendly reference, e.g. PRC-2610-K7Q2M. */
export function createReference(date = new Date()) {
  const yy = String(date.getUTCFullYear()).slice(-2);
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  let code = "";
  for (let i = 0; i < 5; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return `PRC-${yy}${mm}-${code}`;
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
