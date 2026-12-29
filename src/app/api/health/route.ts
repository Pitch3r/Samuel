import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { emailConfigured } from "@/lib/email";
import { forwardedChain } from "@/lib/request";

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
      // Opened in a normal browser, this is the number TRUSTED_PROXY_HOPS should be set to.
      proxies: forwardedChain(request.headers).length,
      time: new Date().toISOString(),
    },
    { status: database === "ok" ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
