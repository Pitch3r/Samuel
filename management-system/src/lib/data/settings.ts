import "server-only";
import { query } from "@/lib/data/db";
import { nowISO } from "@/lib/data/core";
import { withAccessDefaults } from "@/lib/access/policy";
import type { AccessSettings } from "@/lib/types";
import type { ResultSetHeader } from "mysql2/promise";

const CACHE_MS = 10_000;
let cached: { value: AccessSettings; at: number } | null = null;

/** Office access policy. Cached for a few seconds because every request reads it. */
export async function getAccessSettings({ fresh = false } = {}): Promise<AccessSettings> {
  if (!fresh && cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  const rows = await query("SELECT doc FROM settings WHERE id = 'access'");
  const stored = rows[0] ? (JSON.parse(String(rows[0].doc)) as Partial<AccessSettings>) : undefined;
  const value = withAccessDefaults(stored);
  cached = { value, at: Date.now() };
  return value;
}

export async function saveAccessSettings(settings: Omit<AccessSettings, "updatedAt" | "updatedBy">, actorId: string) {
  const value: AccessSettings = { ...settings, updatedAt: nowISO(), updatedBy: actorId };
  await query<ResultSetHeader>("INSERT INTO settings (id, doc) VALUES ('access', ?) ON DUPLICATE KEY UPDATE doc = VALUES(doc)", [JSON.stringify(value)]);
  cached = { value, at: Date.now() };
  return value;
}
