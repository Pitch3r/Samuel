import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

const listening = (server: http.Server) =>
  new Promise<number>((resolve) => server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port)));

/** Runs a copy of the site on a private socket, as Hostinger does, while a stranger listens on the port it was given. */
test("signing in never sends the admin cookie to the port a shared host leaves unused", async ({ page }) => {
  const folder = mkdtempSync(path.join(os.tmpdir(), "prc-socket-"));
  const socketPath = process.platform === "win32" ? `\\\\.\\pipe\\${path.basename(folder)}` : path.join(folder, "site.sock");
  const strangerReceived: string[] = [];
  const stranger = http.createServer((request, response) => {
    strangerReceived.push(`${request.method} ${request.url}, cookie: ${request.headers.cookie ?? "none"}`);
    request.resume();
    response.writeHead(404).end();
  });
  const webServer = http.createServer((request, response) => {
    const forwarded = { "x-forwarded-for": "203.0.113.7", "x-forwarded-proto": "http", "x-forwarded-host": request.headers.host };
    const toSite = http.request(
      { socketPath, path: request.url, method: request.method, headers: { ...request.headers, ...forwarded } },
      (reply) => {
        response.writeHead(reply.statusCode ?? 502, reply.headers);
        reply.pipe(response);
      },
    );
    toSite.on("error", () => response.writeHead(502).end());
    request.pipe(toSite);
  });
  const strangerPort = await listening(stranger);
  const base = `http://127.0.0.1:${await listening(webServer)}`;

  let log = "";
  const site = spawn(
    process.execPath,
    ["--import", pathToFileURL("tests/support/private-socket.mjs").href, "node_modules/next/dist/bin/next", "start", "-p", String(strangerPort)],
    {
      env: {
        ...process.env,
        NODE_ENV: "production",
        PRIVATE_SOCKET: socketPath,
        DATABASE_URL: `file:${path.join(folder, "site.db")}`,
        ADMIN_EMAIL: "admin@example.com",
        ADMIN_PASSWORD: "e2e-password-123",
        SESSION_SECRET: "e2e-session-secret-that-is-long-enough-1234567890",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  );
  site.stdout.on("data", (chunk) => (log += chunk));
  site.stderr.on("data", (chunk) => (log += chunk));

  try {
    await expect.poll(async () => (await page.request.get(`${base}/api/health`)).status(), { timeout: 30_000 }).toBe(200);
    await page.goto(`${base}/admin/login`);
    await page.getByLabel("Email address").fill("admin@example.com");
    await page.getByLabel("Password").fill("e2e-password-123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/admin\/login/);
    expect(strangerReceived).toEqual([]);
    expect(log).not.toContain("failed to get redirect response");
  } finally {
    site.kill();
    for (const server of [stranger, webServer]) {
      server.close();
      server.closeAllConnections();
    }
    await new Promise((resolve) => (site.exitCode !== null || site.signalCode ? resolve(null) : site.once("exit", resolve)));
    rmSync(folder, { recursive: true, force: true });
  }
});
