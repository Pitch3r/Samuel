import type { NextRequest } from "next/server";
import { unsubscribe } from "@/lib/newsletter";

/**
 * Relative Location headers keep the visitor on the public address. An absolute URL built
 * from the request would point at the app's internal address when it runs behind a proxy.
 */
function redirectTo(path: string) {
  return new Response(null, { status: 303, headers: { Location: path } });
}

/**
 * Opening the link only shows a confirmation page. Mail security scanners fetch every link
 * in a message, so unsubscribing on a GET would unsubscribe people the moment an email arrives.
 */
export function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  return redirectTo(`/newsletter/unsubscribe?token=${encodeURIComponent(token)}`);
}

/** The confirmation page's button, and RFC 8058 one-click unsubscribe from mail clients. */
export async function POST(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  let ok = false;
  try {
    ok = await unsubscribe(token);
  } catch (error) {
    console.error("[newsletter] unsubscribe failed", error);
  }
  return redirectTo(`/newsletter/unsubscribed?status=${ok ? "done" : "invalid"}`);
}
