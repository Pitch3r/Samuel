import { chmodSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db";

const opened = globalThis as unknown as { __primeresearchDb?: { client: { close(): void } } };
let folder: string;

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "database-files-"));
});

afterEach(() => {
  opened.__primeresearchDb?.client.close();
  delete opened.__primeresearchDb;
  vi.unstubAllEnvs();
  rmSync(folder, { recursive: true, force: true });
});

it("closes the database, newest entries included, to the server's other accounts", async () => {
  const file = path.join(folder, "primeresearch.db");
  writeFileSync(file, "");
  chmodSync(file, 0o644);
  vi.stubEnv("DATABASE_URL", `file:${file}`);
  await getDb();
  expect(["", "-wal", "-shm"].map((end) => (statSync(file + end).mode & 0o777).toString(8))).toEqual(["600", "600", "600"]);
});
