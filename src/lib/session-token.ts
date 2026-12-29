import { jwtVerify, SignJWT } from "jose";
import { siteSecret } from "@/lib/site-secret";

export const SESSION_COOKIE = "prc_session";
export const SESSION_HOURS = 8;

/** Returns the signing key, or null when production has no strong secret. */
export function sessionKey(): Uint8Array | null {
  const secret = siteSecret();
  return secret ? new TextEncoder().encode(secret) : null;
}

export async function signSession() {
  const key = sessionKey();
  if (!key) throw new Error("SESSION_SECRET must be set to at least 32 characters.");
  return new SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("admin")
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(key);
}

export async function verifySessionToken(token: string | undefined) {
  const key = sessionKey();
  if (!token || !key) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    return payload.role === "admin" ? { role: "admin" as const, expiresAt: payload.exp } : null;
  } catch {
    return null;
  }
}
