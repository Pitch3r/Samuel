import { existsSync, mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { pretendMailServer } from "../support/mail-server";
import { listening, runSite, signIn } from "../support/site";

/** The hosting settings hold a password the mail server refuses, and the owner puts it right from the dashboard. */
test("a mailbox password given in the dashboard is checked, kept only if it works, and used for enquiries", async ({ page }) => {
  const folder = mkdtempSync(path.join(os.tmpdir(), "prc-mail-"));
  const mail = await pretendMailServer("right-password");
  const spare = http.createServer();
  const port = await listening(spare);
  await new Promise((resolve) => spare.close(resolve));
  const base = `http://127.0.0.1:${port}`;
  const settings = { ...mail.settings, SMTP_PASS: "password-in-hosting", MAIL_TO: "team@example.com", FORM_MIN_FILL_MS: "0" };
  const site = runSite(port, folder, settings);

  try {
    await signIn(page, base);
    const box = page.getByLabel("App password for info@example.com");
    await expect(page.getByText("the mail server refused the website's password")).toBeVisible();

    await box.fill("wrong-password");
    await page.getByRole("button", { name: "Check and save" }).click();
    await expect(page.getByText("so it was not saved")).toBeVisible();
    expect(existsSync(path.join(folder, "mail-password"))).toBe(false);

    await box.fill(" right-password ");
    await page.getByRole("button", { name: "Check and save" }).click();
    await expect(page.getByText("Email is working. A test message is on its way to team@example.com")).toBeVisible();
    expect(mail.messages).toHaveLength(1);
    expect(mail.messages[0]).toContain("Subject: Your website can now send email");

    const dashboard = await page.reload();
    expect(await dashboard?.text()).not.toContain("Submissions are still saved here");

    const enquiry = { name: "Mail Test", email: "visitor@example.com", enquiryType: "General enquiry", message: "Does this reach the team?", consent: true };
    expect((await page.request.post(`${base}/api/contact`, { data: enquiry })).ok()).toBe(true);
    await expect.poll(() => mail.messages.length).toBe(3);
    expect(mail.messages.some((message) => message.includes("To: team@example.com") && message.includes("from Mail Test"))).toBe(true);
    expect(mail.messages.some((message) => message.includes("To: visitor@example.com"))).toBe(true);
    expect(site.log()).not.toContain("right-password");
  } finally {
    await site.stop();
    await mail.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
