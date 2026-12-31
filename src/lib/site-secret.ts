import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { databaseFile } from "@/lib/db/location";

const MIN_LENGTH = 32;
const DEV_SECRET = "development-only-session-secret-do-not-use-in-production";

let stored: string | undefined;

/**
 * The site's private random value. It signs admin sessions and salts stored IP hashes.
 * SESSION_SECRET is used when set. Otherwise the live site makes its own once and keeps it
 * beside the database, so it outlives restarts and updates and nobody has to invent one.
 * Null when SESSION_SECRET is too short, or when there is no folder to keep a value in.
 */
export function siteSecret(): string | null {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= MIN_LENGTH) return configured;
  if (process.env.NODE_ENV !== "production") return DEV_SECRET;
  if (configured) return null;
  return (stored ??= storedSecret() ?? undefined) ?? null;
}

function storedSecret() {
  const database = databaseFile();
  if (!database) return null;
  const file = path.join(path.dirname(database), "session-secret");
  try {
    mkdirSync(path.dirname(file), { recursive: true });
    try {
      // "wx" never replaces an existing file, so two processes starting together agree on one value.
      writeFileSync(file, randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    const value = readFileSync(file, "utf8").trim();
    return value.length >= MIN_LENGTH ? value : null;
  } catch (error) {
    console.error("[secret] could not read or create the session secret", error);
    return null;
  }
}
