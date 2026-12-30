import "server-only";
import path from "node:path";

/**
 * Server configuration, read from environment variables. On Hostinger these
 * are set under the website's Node.js settings (see README, section 3).
 */

export const isProduction = process.env.NODE_ENV === "production";

/** MySQL or MariaDB connection, e.g. mysql://user:password@127.0.0.1:3306/database */
export function databaseUrl() {
  const url = process.env.DATABASE_URL?.trim();
  if (url) return url;
  const { DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, DB_PORT } = process.env;
  if (DB_HOST && DB_USER && DB_NAME) {
    const password = DB_PASSWORD ? `:${encodeURIComponent(DB_PASSWORD)}` : "";
    return `mysql://${encodeURIComponent(DB_USER)}${password}@${DB_HOST}:${DB_PORT || 3306}/${DB_NAME}`;
  }
  return undefined;
}

/** Host and database name for display (never the password). */
export function databaseSummary() {
  const url = databaseUrl();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return { host: parsed.hostname, database: parsed.pathname.replace(/^\//, "") };
  } catch {
    return null;
  }
}

export function isDatabaseConfigured() {
  return Boolean(databaseUrl());
}

/**
 * Folder for uploaded files (assignment files and profile photos). On Hostinger
 * it must be outside the app's folder, which every deployment replaces.
 */
export function storageDir() {
  const dir = process.env.STORAGE_DIR?.trim();
  if (dir) return path.resolve(dir);
  return path.resolve(process.cwd(), "storage");
}

/** True when uploads would be kept inside the app folder in production, where a deployment deletes them. */
export function storageAtRisk() {
  if (!isProduction) return false;
  const relative = path.relative(process.cwd(), storageDir());
  return !relative.startsWith("..") && !path.isAbsolute(relative);
}

const DEV_SECRET = "development-only-secret-for-the-management-system-do-not-use";

/** Key that signs session and device cookies. Production refuses to run without a strong one. */
export function signingKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 32) return new TextEncoder().encode(secret);
  if (!isProduction) return new TextEncoder().encode(DEV_SECRET);
  throw new Error("SESSION_SECRET must be set to a random value of at least 32 characters.");
}

export function hasSigningKey() {
  return (process.env.SESSION_SECRET?.trim().length ?? 0) >= 32 || !isProduction;
}

/**
 * How to find the visitor's IP address behind the hosting platform's proxy.
 *  - "x-forwarded-for:N" (default "x-forwarded-for:1"): the Nth address from the right.
 *    Hostinger appends the visitor's address last, so 1 is right there.
 *  - "auto": Vercel's x-real-ip when running on Vercel, otherwise as x-forwarded-for:1.
 *  - Any other value is read as a header name, for example "cf-connecting-ip".
 * The administrator's Office access page shows what was detected. See README.
 */
export function clientIpSource() {
  return (process.env.CLIENT_IP_SOURCE || "x-forwarded-for:1").trim().toLowerCase();
}
