import "server-only";
import { createReadStream } from "node:fs";
import { chmod, mkdir, rename, rm, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { storageAtRisk, storageDir } from "@/lib/env";
import { newId } from "@/lib/ids";

/*
 * Uploaded files live on the server's disk under STORAGE_DIR (outside the
 * app folder on Hostinger). Keys are relative paths the server makes, such as
 * "assignments/<id>/<file>". Files are readable only by the app's account and
 * are served through the app after its permission checks, never directly.
 */

function resolveKey(key: string) {
  if (storageAtRisk()) {
    // A deployment replaces the app folder, so files kept inside it would be lost.
    throw new Error("STORAGE_DIR must point to a folder outside the app folder in production. See README, section 3.");
  }
  const root = storageDir();
  const full = path.resolve(root, key);
  if (!full.startsWith(root + path.sep)) throw new Error("Invalid storage key.");
  return full;
}

export async function saveFile(key: string, data: Buffer) {
  const full = resolveKey(key);
  await mkdir(path.dirname(full), { recursive: true, mode: 0o700 });
  // Write to a temporary name first, so a half-written file is never served.
  const temporary = `${full}.${newId(6)}.part`;
  await writeFile(temporary, data, { mode: 0o600 });
  await rename(temporary, full);
  await chmod(full, 0o600).catch(() => undefined);
}

/** Size in bytes, or null when the file does not exist. */
export async function fileSize(key: string) {
  try {
    return (await stat(resolveKey(key))).size;
  } catch {
    return null;
  }
}

export function openFile(key: string) {
  return createReadStream(resolveKey(key));
}

export async function removeFile(key: string) {
  await unlink(resolveKey(key)).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
}

/** Removes a whole folder of files, e.g. everything uploaded to one assignment. */
export async function removeFolder(prefix: string) {
  await rm(resolveKey(prefix.replace(/\/+$/, "")), { recursive: true, force: true });
}
