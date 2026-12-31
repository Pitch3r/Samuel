import { spawn } from "node:child_process";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

const ADMIN = { email: "admin@example.com", password: "e2e-password-123" };

export const listening = (server: http.Server) =>
  new Promise<number>((resolve) => server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port)));

/** Runs a second copy of the built site, for tests that need settings of their own. Its data goes in the folder given. */
export function runSite(port: number, folder: string, settings: Record<string, string>, nodeArgs: string[] = []) {
  let log = "";
  const site = spawn(process.execPath, [...nodeArgs, "node_modules/next/dist/bin/next", "start", "-p", String(port)], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      DATABASE_URL: `file:${path.join(folder, "site.db")}`,
      ADMIN_EMAIL: ADMIN.email,
      ADMIN_PASSWORD: ADMIN.password,
      SESSION_SECRET: "e2e-session-secret-that-is-long-enough-1234567890",
      NEXT_TELEMETRY_DISABLED: "1",
      ...settings,
    },
  });
  site.stdout.on("data", (chunk) => (log += chunk));
  site.stderr.on("data", (chunk) => (log += chunk));
  return {
    log: () => log,
    stop: async () => {
      site.kill();
      await new Promise((resolve) => (site.exitCode !== null || site.signalCode ? resolve(null) : site.once("exit", resolve)));
    },
  };
}

/** Waits for the site to answer, then signs in to its dashboard. */
export async function signIn(page: Page, base: string) {
  const answers = () => page.request.get(`${base}/api/health`).then((reply) => reply.status(), () => 0);
  await expect.poll(answers, { timeout: 30_000 }).toBe(200);
  await page.goto(`${base}/admin/login`);
  await page.getByLabel("Email address").fill(ADMIN.email);
  await page.getByLabel("Password").fill(ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
}
