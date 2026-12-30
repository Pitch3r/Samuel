import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { ADMIN, PASSWORD, TEST_DATABASE_URL, resetDevicesAndLimits, setAccess } from "./helpers";

const listening = (server: http.Server) =>
  new Promise<number>((resolve) => server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port)));

/**
 * Runs a copy of the built app on a private socket, as Hostinger does, while a
 * stranger listens on the port it was given. Signing in and out (form actions
 * that redirect) must never send the session cookie to that port.
 */
test("signing in and out never sends the session cookie to the port a shared host leaves unused", async ({ page }) => {
  await resetDevicesAndLimits();
  await setAccess({ enforce: false });

  const folder = mkdtempSync(path.join(os.tmpdir(), "prms-socket-"));
  const socketPath = path.join(folder, "app.sock");
  const strangerReceived: string[] = [];
  const stranger = http.createServer((request, response) => {
    strangerReceived.push(`${request.method} ${request.url}, cookie: ${request.headers.cookie ?? "none"}`);
    request.resume();
    response.writeHead(404).end();
  });
  const front = http.createServer((request, response) => {
    const forwarded = { "x-forwarded-for": "203.0.113.7", "x-forwarded-proto": "http", "x-forwarded-host": request.headers.host };
    const toApp = http.request({ socketPath, path: request.url, method: request.method, headers: { ...request.headers, ...forwarded } }, (reply) => {
      response.writeHead(reply.statusCode ?? 502, reply.headers);
      reply.pipe(response);
    });
    toApp.on("error", () => response.writeHead(502).end());
    request.pipe(toApp);
  });
  const base = `http://127.0.0.1:${await listening(front)}`;
  const strangerPort = await listening(stranger);

  let log = "";
  const app = spawn(
    process.execPath,
    ["--import", pathToFileURL("tests/support/private-socket.mjs").href, "node_modules/next/dist/bin/next", "start", "-p", String(strangerPort)],
    {
      env: {
        ...process.env,
        NODE_ENV: "production",
        PRIVATE_SOCKET: socketPath,
        DATABASE_URL: TEST_DATABASE_URL,
        STORAGE_DIR: path.join(folder, "storage"),
        SESSION_SECRET: "e2e-session-secret-that-is-long-enough-123456",
        CLIENT_IP_SOURCE: "x-forwarded-for:1",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  );
  app.stdout.on("data", (chunk) => (log += chunk));
  app.stderr.on("data", (chunk) => (log += chunk));

  try {
    const answers = () => page.request.get(`${base}/login`).then((reply) => reply.status(), () => 0);
    await expect.poll(answers, { timeout: 60_000 }).toBe(200);
    await page.goto(`${base}/login`);
    await page.fill("#email", ADMIN);
    await page.fill("#password", PASSWORD);
    await page.click("button[type=submit]");
    await expect(page).toHaveURL(/\/dashboard/);
    await page.getByRole("button", { name: "Sign out" }).first().click();
    await expect(page).toHaveURL(/\/login/);
    expect(strangerReceived).toEqual([]);
    expect(log).not.toContain("failed to get redirect response");
  } finally {
    app.kill();
    await new Promise((resolve) => (app.exitCode !== null || app.signalCode ? resolve(null) : app.once("exit", resolve)));
    for (const server of [stranger, front]) {
      server.close();
      server.closeAllConnections();
    }
    rmSync(folder, { recursive: true, force: true });
  }
});
