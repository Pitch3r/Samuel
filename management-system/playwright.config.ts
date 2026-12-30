import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a local MySQL or MariaDB test database (see
 * README, "For developers"): the suite seeds it, builds the app and serves it
 * on port 3100.
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const testEnv = {
  DATABASE_URL: process.env.E2E_DATABASE_URL ?? "mysql://prms:prms-local-password@127.0.0.1:3306/prms_test",
  STORAGE_DIR: path.resolve("test-results/storage"),
  SESSION_SECRET: "e2e-session-secret-that-is-long-enough-123456",
  SETUP_KEY: "e2e-setup-key-123",
  CLIENT_IP_SOURCE: "x-forwarded-for:1",
};

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : undefined,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: process.env.E2E_DEV ? `npx next dev -p ${PORT}` : `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    env: testEnv,
  },
});
