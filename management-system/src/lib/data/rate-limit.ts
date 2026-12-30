import "server-only";
import { inTransaction, query } from "@/lib/data/db";
import { sha256 } from "@/lib/ids";
import type { ResultSetHeader } from "mysql2/promise";

/**
 * Fixed-window rate limit stored in the database, so it holds across server
 * processes. Returns false once `limit` hits have been recorded in the window.
 */
export async function consumeRateLimit(key: string, { limit, windowMs }: { limit: number; windowMs: number }) {
  const id = sha256(key).slice(0, 40);
  const now = Date.now();
  return inTransaction(async (conn) => {
    const rows = await query("SELECT hits, window_start FROM rate_limits WHERE id = ? FOR UPDATE", [id], conn);
    const row = rows[0] as { hits: number; window_start: number | string } | undefined;
    if (!row || now - Number(row.window_start) >= windowMs) {
      await query<ResultSetHeader>(
        `INSERT INTO rate_limits (id, doc, hits, window_start, expires_at) VALUES (?, '{}', 1, ?, ?)
         ON DUPLICATE KEY UPDATE hits = 1, window_start = VALUES(window_start), expires_at = VALUES(expires_at)`,
        [id, now, now + windowMs],
        conn,
      );
      return true;
    }
    if (row.hits >= limit) return false;
    await query<ResultSetHeader>("UPDATE rate_limits SET hits = hits + 1 WHERE id = ?", [id], conn);
    return true;
  });
}

export async function clearRateLimit(key: string) {
  await query<ResultSetHeader>("DELETE FROM rate_limits WHERE id = ?", [sha256(key).slice(0, 40)]);
  // Housekeeping: drop windows that ended long ago.
  await query<ResultSetHeader>("DELETE FROM rate_limits WHERE expires_at < ?", [Date.now() - 86_400_000]);
}
