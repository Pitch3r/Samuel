import { chmodSync } from "node:fs";

/**
 * Lets only the site's own account open these files, however they were made. They hold people's details and
 * passwords, and a shared server has other customers on it. Files that do not exist are skipped.
 */
export function keepPrivate(...files: string[]) {
  for (const file of files) {
    try {
      chmodSync(file, 0o600);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.warn(`[files] could not make ${file} private`, error);
    }
  }
}
