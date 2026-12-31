import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let folder: string;
let secretFile: string;

/** Loads the modules afresh, as a restarted or newly deployed app would. */
async function restart() {
  vi.resetModules();
  const [{ siteSecret }, { signSession, verifySessionToken }, { hashIp }] = await Promise.all([
    import("@/lib/site-secret"),
    import("@/lib/session-token"),
    import("@/lib/request"),
  ]);
  return { siteSecret, signSession, verifySessionToken, hashIp };
}

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "site-secret-"));
  secretFile = path.join(folder, "data", "session-secret");
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SESSION_SECRET", "");
  vi.stubEnv("DATABASE_URL", `file:${folder}/data/primeresearch.db`);
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(folder, { recursive: true, force: true });
});

describe("siteSecret", () => {
  it("makes a strong value once and keeps it, privately, beside the database", async () => {
    const first = (await restart()).siteSecret();
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(readFileSync(secretFile, "utf8")).toBe(first);
    expect(statSync(secretFile).mode & 0o777).toBe(0o600);
    expect((await restart()).siteSecret()).toBe(first);
  });

  it("keeps people signed in, and IP hashes comparable, after an update", async () => {
    const before = await restart();
    const token = await before.signSession();
    const after = await restart();
    expect(await after.verifySessionToken(token)).toMatchObject({ role: "admin" });
    expect(after.hashIp("41.72.1.2")).toBe(before.hashIp("41.72.1.2"));
  });

  it("uses SESSION_SECRET when it is set, and refuses one that is too short", async () => {
    vi.stubEnv("SESSION_SECRET", "a-configured-secret-of-at-least-32-characters");
    expect((await restart()).siteSecret()).toBe("a-configured-secret-of-at-least-32-characters");
    vi.stubEnv("SESSION_SECRET", "too-short");
    const { siteSecret, verifySessionToken } = await restart();
    expect(siteSecret()).toBeNull();
    expect(await verifySessionToken("any.token.here")).toBeNull();
  });

  it("needs SESSION_SECRET when the database is remote, and still never uses a guessable salt", async () => {
    vi.stubEnv("DATABASE_URL", "libsql://example.turso.io");
    const first = await restart();
    expect(first.siteSecret()).toBeNull();
    expect(first.hashIp("41.72.1.2")).toBe(first.hashIp("41.72.1.2"));
    expect((await restart()).hashIp("41.72.1.2")).not.toBe(first.hashIp("41.72.1.2"));
  });

  it("does not trust a damaged file", async () => {
    await restart().then(({ siteSecret }) => siteSecret());
    writeFileSync(secretFile, "short");
    expect((await restart()).siteSecret()).toBeNull();
  });
});
