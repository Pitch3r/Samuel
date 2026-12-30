/**
 * Creates an administrator account from the command line, as an alternative
 * to the /setup page, or resets an existing administrator's password.
 *
 *   npm run create-admin -- --email you@example.com --name "Your Name"
 */
import { createInterface } from "node:readline/promises";
import type { ResultSetHeader } from "mysql2/promise";
import { closePool, query } from "../src/lib/data/db";
import { createAccount, setPassword } from "../src/lib/data/users";
import { endAllSessionsFor } from "../src/lib/data/sessions";

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : undefined;
}

async function main() {
  const email = arg("email")?.trim().toLowerCase();
  const name = arg("name")?.trim();
  if (!email || !name) {
    console.error('Usage: npm run create-admin -- --email you@example.com --name "Your Name"');
    process.exit(1);
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const password = (await rl.question("Password (10+ characters, letters and numbers): ")).trim();
  rl.close();
  if (password.length < 10 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
    console.error("That password is too weak.");
    process.exit(1);
  }

  const rows = await query("SELECT id, role FROM users WHERE email = ?", [email]);
  const existing = rows[0] as { id: string; role: string } | undefined;
  if (existing) {
    if (existing.role !== "admin") {
      console.error("That email belongs to an employee account. Use a different email for the administrator.");
      process.exit(1);
    }
    await setPassword(existing.id, password);
    await endAllSessionsFor(existing.id, "password-reset");
    await query<ResultSetHeader>("UPDATE users SET doc = JSON_SET(doc, '$.status', 'active') WHERE id = ?", [existing.id]);
    console.log(`Password reset for the administrator ${email}.`);
  } else {
    await createAccount({ email, password, role: "admin", displayName: name, jobTitle: "Managing Consultant", department: "Management" });
    console.log(`Administrator ready: ${email}`);
  }
}

main().then(
  async () => {
    await closePool();
    process.exit(0);
  },
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
