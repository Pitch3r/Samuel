import "server-only";
import { query } from "@/lib/data/db";
import { sha256 } from "@/lib/ids";
import type { ResultSetHeader } from "mysql2/promise";

/**
 * Fixed-window rate limit stored in the database, so it holds across server
 * processes. Returns false once `limit` hits have been recorded in the window.
 */
export async function consumeRateLimit(key: string, { limit, windowMs }: { limit: number; windowMs: number }) {
  const id = sha256(key).slice(0, 40);
  const now = Date.now();
  // One atomic statement: start a new window when the old one has ended, otherwise count the hit.
  // (MySQL applies the assignments left to right, so hits is decided before window_start moves.)
  await query<ResultSetHeader>(
    `INSERT INTO rate_limits (id, doc, hits, window_start, expires_at) VALUES (?, '{}', 1, ?, ?)
     ON DUPLICATE KEY UPDATE
       hits = IF(? - window_start >= ?, 1, hits + 1),
       expires_at = IF(? - window_start >= ?, ?, expires_at),
       window_start = IF(? - window_start >= ?, ?, window_start)`,
    [id, now, now + windowMs, now, windowMs, now, windowMs, now + windowMs, now, windowMs, now],
  );
  const rows = await query("SELECT hits FROM rate_limits WHERE id = ?", [id]);
  return Number(rows[0]?.hits ?? 1) <= limit;
}

export async function clearRateLimit(key: string) {
  await query<ResultSetHeader>("DELETE FROM rate_limits WHERE id = ?", [sha256(key).slice(0, 40)]);
  // Housekeeping: drop windows that ended long ago.
  await query<ResultSetHeader>("DELETE FROM rate_limits WHERE expires_at < ?", [Date.now() - 86_400_000]);
}
