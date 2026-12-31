import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { emailConfigured } from "@/lib/email";
import { describeProxies } from "@/lib/request";

export const dynamic = "force-dynamic";

/** Uptime check for hosting dashboards and monitors. */
export async function GET(request: Request) {
  let database: "ok" | "error" = "ok";
  try {
    const db = await getDb();
    await db.run(sql`SELECT 1`);
  } catch {
    database = "error";
  }
  return Response.json(
    {
      ok: database === "ok",
      database,
      email: emailConfigured() ? "configured" : "not configured",
      // For checking TRUSTED_PROXY_HOPS: see "Trusted proxies" in README.md.
      proxies: describeProxies(request.headers),
      time: new Date().toISOString(),
    },
    { status: database === "ok" ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
