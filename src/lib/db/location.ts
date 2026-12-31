import path from "node:path";

export function databaseUrl() {
  return process.env.DATABASE_URL?.trim() || "file:./data/primeresearch.db";
}

/** The SQLite file's full path, or null when the database is remote or in memory. */
export function databaseFile(url = databaseUrl()) {
  if (!url.startsWith("file:")) return null;
  const file = url.slice("file:".length);
  return file && file !== ":memory:" ? path.resolve(file) : null;
}
