import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emailConfigured } from "@/lib/email";
import { canStoreMailPassword, storedMailPassword, storeMailPassword } from "@/lib/mail-password";
import { pretendMailServer } from "../support/mail-server";

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "email-"));
  vi.stubEnv("DATABASE_URL", `file:${folder}/data/primeresearch.db`);
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(folder, { recursive: true, force: true });
});

/** A pretend mail server that the site is set up to use. */
async function connectedMailServer(password: string, refusal?: string) {
  const server = await pretendMailServer(password, refusal);
  for (const [name, value] of Object.entries(server.settings)) vi.stubEnv(name, value);
  return server;
}

/** A fresh copy of the module, as a separate running copy of the site has, because answers are remembered. */
async function freshMailStatus() {
  vi.resetModules();
  return (await import("@/lib/email")).mailStatus;
}

describe("mailStatus", () => {
  it("is off until email is set up, and says when only the password is missing", async () => {
    vi.stubEnv("SMTP_HOST", "");
    expect(await (await freshMailStatus())()).toBe("off");
    const server = await connectedMailServer("right-password");
    vi.stubEnv("SMTP_PASS", "");
    expect(await (await freshMailStatus())()).toBe("no-password");
    expect(server.signIns).toEqual([]);
    await server.close();
  });

  it("accepts the right password, even when it was pasted with a stray space or line break", async () => {
    const server = await connectedMailServer("right-password");
    vi.stubEnv("SMTP_PASS", " right-password\n");
    expect(await (await freshMailStatus())()).toBe("ready");
    expect(server.signIns).toEqual(["right-password"]);
    await server.close();
  });

  it("reports a refused password, and does not try it again on every page load", async () => {
    const server = await connectedMailServer("right-password");
    vi.stubEnv("SMTP_PASS", "old-password");
    const mailStatus = await freshMailStatus();
    expect(await Promise.all([mailStatus(), mailStatus()])).toEqual(["refused", "refused"]);
    expect(await mailStatus()).toBe("refused");
    expect(server.signIns).toHaveLength(1);

    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 6 * 60 * 1000);
    expect(await mailStatus()).toBe("refused");
    expect(server.signIns).toHaveLength(2);
    await server.close();
  });

  it("uses a password saved in the dashboard at once, in every running copy of the site", async () => {
    const server = await connectedMailServer("right-password");
    vi.stubEnv("SMTP_PASS", "old-password");
    const copies = [await freshMailStatus(), await freshMailStatus()];
    expect(await Promise.all(copies.map((mailStatus) => mailStatus()))).toEqual(["refused", "refused"]);
    expect(storeMailPassword("right-password")).toBe(true);
    expect(await Promise.all(copies.map((mailStatus) => mailStatus()))).toEqual(["ready", "ready"]);
    await server.close();
  });

  it("does not call the password wrong when the mail server is silent or only says not now", async () => {
    vi.stubEnv("SMTP_PASS", "right-password");
    const busy = await connectedMailServer("", "454 4.7.0 Too many attempts, try again later");
    expect(await (await freshMailStatus())()).toBe("unreachable");
    await busy.close();
    expect(await (await freshMailStatus())()).toBe("unreachable");
  });
});

describe("storeMailPassword", () => {
  it("keeps the password beside the database, for the site's own account only, and replaces it whole", () => {
    storeMailPassword("a-much-longer-first-password");
    storeMailPassword("second");
    const file = path.join(folder, "data", "mail-password");
    expect(readFileSync(file, "utf8")).toBe("second");
    expect(statSync(file).mode & 0o777).toBe(0o600);
  });

  it("closes a file that was put there by hand to the server's other accounts", () => {
    const file = path.join(folder, "data", "mail-password");
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, "placed-by-hand\n");
    chmodSync(file, 0o644);
    expect(storedMailPassword()).toBe("placed-by-hand");
    expect(statSync(file).mode & 0o777).toBe(0o600);
  });

  it("has nowhere to keep one when the database is remote", () => {
    vi.stubEnv("DATABASE_URL", "libsql://example.turso.io");
    expect(canStoreMailPassword()).toBe(false);
    expect(storeMailPassword("a-password")).toBe(false);
  });
});

describe("emailConfigured", () => {
  it("counts a mailbox without its password as not ready", () => {
    vi.stubEnv("SMTP_HOST", "smtp.example.com");
    vi.stubEnv("SMTP_USER", "info@example.com");
    vi.stubEnv("SMTP_PASS", "");
    expect(emailConfigured()).toBe(false);
    vi.stubEnv("SMTP_PASS", "a-mailbox-password");
    expect(emailConfigured()).toBe(true);
  });

  it("needs a server, and accepts one that has no sign-in", () => {
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("SMTP_PASS", "");
    vi.stubEnv("SMTP_HOST", "");
    expect(emailConfigured()).toBe(false);
    vi.stubEnv("SMTP_HOST", "smtp.example.com");
    expect(emailConfigured()).toBe(true);
  });
});
