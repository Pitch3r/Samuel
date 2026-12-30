import "server-only";
import { unstable_rethrow } from "next/navigation";
import { NotAllowedError, NotFoundError } from "@/lib/data/core";
import type { ActionResult } from "@/lib/types";

const ERROR_MESSAGES: Record<string, string> = {
  "email-already-exists": "Another account already uses that email address.",
  ER_DUP_ENTRY: "That record already exists.",
};

/**
 * Converts an error thrown inside a server action into a message for the form.
 * Redirects and other Next.js control flow are re-thrown untouched.
 */
export function actionError(error: unknown): ActionResult<never> {
  unstable_rethrow(error);
  if (error instanceof NotAllowedError || error instanceof NotFoundError) return { ok: false, message: error.message };
  const code = (error as { code?: string; errorInfo?: { code?: string } })?.errorInfo?.code ?? (error as { code?: string })?.code;
  if (code && Object.hasOwn(ERROR_MESSAGES, code)) return { ok: false, message: ERROR_MESSAGES[code]! };
  console.error(error);
  return { ok: false, message: "Something went wrong. Please try again." };
}
