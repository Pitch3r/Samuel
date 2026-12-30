import { mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { listening, runSite, signIn } from "../support/site";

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
  const base = `http://127.0.0.1:${await listening(webServer)}`;
  const onSocket = ["--import", pathToFileURL("tests/support/private-socket.mjs").href];
  const site = runSite(await listening(stranger), folder, { PRIVATE_SOCKET: socketPath }, onSocket);

  try {
    await signIn(page, base);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/admin\/login/);
    expect(strangerReceived).toEqual([]);
    expect(site.log()).not.toContain("failed to get redirect response");
  } finally {
    await site.stop();
    for (const server of [stranger, webServer]) {
      server.close();
      server.closeAllConnections();
    }
    rmSync(folder, { recursive: true, force: true });
  }
});
