import { execSync } from "node:child_process";
import { TEST_DATABASE_URL } from "./helpers";

/** Reseeds the test database with the demo data before the suite runs. */
export default function globalSetup() {
  execSync("npx tsx --conditions=react-server scripts/seed-demo.ts", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}
