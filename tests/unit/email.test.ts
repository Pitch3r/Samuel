import net, { type AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emailConfigured } from "@/lib/email";

afterEach(() => vi.unstubAllEnvs());

/** A mail server that knows one password and counts how often someone signs in. */
async function pretendMailServer(password: string) {
  const signIns: string[] = [];
  const server = net.createServer((socket) => {
    socket.on("error", () => {});
    socket.write("220 pretend\r\n");
    socket.on("data", (chunk) => {
      const line = chunk.toString().trim();
      if (/^EHLO/i.test(line)) socket.write("250-pretend\r\n250 AUTH PLAIN\r\n");
      else if (/^AUTH PLAIN /i.test(line)) {
        const given = Buffer.from(line.slice(11), "base64").toString().split("\0")[2] ?? "";
        signIns.push(given);
        socket.write(given === password ? "235 welcome\r\n" : "535 5.7.8 Authentication failed\r\n");
      } else if (/^QUIT/i.test(line)) socket.end("221 bye\r\n");
      else socket.write("250 ok\r\n");
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  vi.stubEnv("SMTP_HOST", "127.0.0.1");
  vi.stubEnv("SMTP_PORT", String(port));
  vi.stubEnv("SMTP_SECURE", "false");
  vi.stubEnv("SMTP_USER", "info@example.com");
  return { signIns, close: () => new Promise((resolve) => server.close(resolve)) };
}

/** A fresh copy of the module, because the answer is remembered between calls. */
async function freshMailStatus() {
  vi.resetModules();
  return (await import("@/lib/email")).mailStatus;
}

describe("mailStatus", () => {
  it("is off until email is set up", async () => {
    vi.stubEnv("SMTP_HOST", "");
    expect(await (await freshMailStatus())()).toBe("off");
  });

  it("accepts the right password, even when it was pasted with a stray space or line break", async () => {
    const server = await pretendMailServer("right-password");
    vi.stubEnv("SMTP_PASS", " right-password\n");
    expect(await (await freshMailStatus())()).toBe("ready");
    expect(server.signIns).toEqual(["right-password"]);
    await server.close();
  });

  it("reports a refused password, and does not try it again on every page load", async () => {
    const server = await pretendMailServer("right-password");
    vi.stubEnv("SMTP_PASS", "old-password");
    const mailStatus = await freshMailStatus();
    expect(await Promise.all([mailStatus(), mailStatus()])).toEqual(["refused", "refused"]);
    expect(await mailStatus()).toBe("refused");
    expect(server.signIns).toHaveLength(1);

    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 6 * 60 * 1000);
    vi.stubEnv("SMTP_PASS", "right-password");
    expect(await mailStatus()).toBe("ready");
    await server.close();
  });

  it("tells a silent mail server from a refused password", async () => {
    const server = await pretendMailServer("right-password");
    await server.close();
    vi.stubEnv("SMTP_PASS", "right-password");
    expect(await (await freshMailStatus())()).toBe("unreachable");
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
