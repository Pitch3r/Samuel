import "server-only";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { databaseFile } from "@/lib/db/location";
import { keepPrivate } from "@/lib/keep-private";

/**
 * The mailbox password given in the dashboard is kept beside the database, readable only by the site's own
 * account, so it outlives restarts and updates. Null when the database is remote: there is no folder to use.
 */
function passwordFile() {
  const database = databaseFile();
  return database && path.join(path.dirname(database), "mail-password");
}

export function canStoreMailPassword() {
  return passwordFile() !== null;
}

/** Read every time: a host can run several copies of the site, and any of them may have saved a new one. */
export function storedMailPassword() {
  const file = passwordFile();
  if (!file) return null;
  // A file put there through a hosting panel can be open to other accounts on the server.
  keepPrivate(file);
  try {
    return readFileSync(file, "utf8").trim() || null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error("[mail] could not read the saved password", error);
    return null;
  }
}

/** Returns whether the password could be saved. */
export function storeMailPassword(password: string) {
  const file = passwordFile();
  if (!file) return false;
  try {
    mkdirSync(path.dirname(file), { recursive: true });
    // Swapped in whole, so another copy of the site never reads half a password.
    const draft = `${file}.${process.pid}.tmp`;
    writeFileSync(draft, password, { mode: 0o600 });
    renameSync(draft, file);
    return true;
  } catch (error) {
    console.error("[mail] could not save the password", error);
    return false;
  }
}
