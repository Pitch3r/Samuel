import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";

export const PASSWORD = "Prime2026!demo";
export const ADMIN = "admin@primeresearch.test";
export const CHANDA = "chanda@primeresearch.test";
export const MUTALE = "mutale@primeresearch.test";

export const OFFICE_IP = "41.72.100.10";
export const HOME_IP = "102.145.33.7";

/** The test database (seeded by global-setup.ts). */
export const TEST_DATABASE_URL = process.env.E2E_DATABASE_URL ?? "mysql://prms:prms-local-password@127.0.0.1:3306/prms_test";

let pool: Pool | undefined;
function db() {
  pool ??= mysql.createPool({ uri: TEST_DATABASE_URL, connectionLimit: 2, charset: "utf8mb4" });
  return pool;
}

type Doc = Record<string, unknown> & { id: string };

/** Documents of a table, optionally filtered on one indexed column. */
export async function docs(table: string, where?: { column: string; value: string | number }): Promise<Doc[]> {
  const sql = where ? `SELECT id, doc FROM \`${table}\` WHERE \`${where.column}\` = ?` : `SELECT id, doc FROM \`${table}\``;
  const [rows] = await db().query<RowDataPacket[]>(sql, where ? [where.value] : []);
  return rows.map((row) => ({ ...JSON.parse(String(row.doc)), id: String(row.id) }));
}

export async function doc(table: string, id: string) {
  return (await docs(table)).find((item) => item.id === id) ?? null;
}

/** Merges fields into a stored document (tests only; the app keeps indexed columns in step itself). */
export async function patchDoc(table: string, id: string, patch: Record<string, unknown>, columns: Record<string, unknown> = {}) {
  const current = await doc(table, id);
  if (!current) throw new Error(`${table}/${id} not found`);
  const { id: _id, ...rest } = { ...current, ...patch };
  void _id;
  const sets = ["doc = ?", ...Object.keys(columns).map((name) => `\`${name}\` = ?`)];
  await db().query(`UPDATE \`${table}\` SET ${sets.join(", ")} WHERE id = ?`, [JSON.stringify(rest), ...Object.values(columns), id]);
}

type AccessPatch = {
  enforce?: boolean;
  device?: { enabled: boolean; mode: "first-sign-in" | "registered"; maxPerEmployee: number };
  network?: { enabled: boolean; allowed: string[] };
  hours?: { enabled: boolean; days: number[]; start: string; end: string };
  location?: { enabled: boolean; latitude: number | null; longitude: number | null; radiusMeters: number };
};

/** Replaces the office access policy. The app caches it for up to 10 seconds per server. */
export async function setAccess(patch: AccessPatch) {
  const value = {
    enforce: true,
    device: { enabled: false, mode: "first-sign-in", maxPerEmployee: 1 },
    network: { enabled: false, allowed: [] },
    hours: { enabled: false, days: [1, 2, 3, 4, 5], start: "07:00", end: "19:00" },
    location: { enabled: false, latitude: null, longitude: null, radiusMeters: 150 },
    sessionHours: 10,
    ...patch,
  };
  await db().query("INSERT INTO settings (id, doc) VALUES ('access', ?) ON DUPLICATE KEY UPDATE doc = VALUES(doc)", [JSON.stringify(value)]);
  await new Promise((resolve) => setTimeout(resolve, 10_500));
}

export async function resetDevicesAndLimits() {
  for (const table of ["devices", "rate_limits", "sessions"]) await db().query(`DELETE FROM \`${table}\``);
}

export async function uidOf(email: string) {
  const [rows] = await db().query<RowDataPacket[]>("SELECT id FROM users WHERE email = ?", [email]);
  if (!rows[0]) throw new Error(`No user ${email}`);
  return String(rows[0].id);
}

/** A fresh browser profile, like a separate computer, seen from the given IP address. */
export async function computer(browser: Browser, ip = OFFICE_IP) {
  return browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": ip } });
}

export async function signIn(context: BrowserContext, email: string, password = PASSWORD): Promise<Page> {
  const page = await context.newPage();
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button[type=submit]");
  await page.waitForLoadState("networkidle");
  return page;
}

export async function expectSignedIn(page: Page) {
  await expect(page).toHaveURL(/\/dashboard/);
}

export async function expectRefused(page: Page, message: RegExp) {
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText(message)).toBeVisible();
}
