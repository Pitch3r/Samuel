import { expect, test } from "@playwright/test";
import { ADMIN, CHANDA, computer, docs, resetDevicesAndLimits, setAccess, signIn, uidOf } from "./helpers";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  await resetDevicesAndLimits();
  await setAccess({ enforce: false });
});

test("employees cannot open administrator pages", async ({ browser }) => {
  const pc = await computer(browser);
  const page = await signIn(pc, CHANDA);
  for (const path of ["/team", "/clients", "/reports", "/settings", "/settings/access", "/settings/activity", "/assignments/new"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/dashboard\?denied=1/);
  }
  await pc.close();
});

test("employees only see their own assignments", async ({ browser }) => {
  const chanda = await uidOf(CHANDA);
  const all = await docs("assignments");
  const notMine = all.find((item) => !(item.assigneeIds as string[]).includes(chanda))!;
  const mine = all.find((item) => (item.assigneeIds as string[]).includes(chanda))!;

  const pc = await computer(browser);
  const page = await signIn(pc, CHANDA);
  await page.goto("/assignments");
  await expect(page.getByText(mine.title as string).first()).toBeVisible();
  await expect(page.getByText(notMine.title as string)).toHaveCount(0);

  const response = await page.goto(`/assignments/${notMine.id}`);
  expect(response?.status()).toBe(404);
  await pc.close();
});

test("API routes require a session and respect roles", async ({ browser, request }) => {
  const assignment = (await docs("assignments"))[0]!;
  expect((await request.get(`/api/files/${assignment.id}/nope`)).status()).toBe(401);
  expect((await request.get("/api/export/assignments")).status()).toBe(401);
  expect((await request.get(`/api/avatar/${await uidOf(ADMIN)}`)).status()).toBe(401);

  const pc = await computer(browser);
  const page = await signIn(pc, CHANDA);
  expect((await page.request.get("/api/export/assignments")).status()).toBe(403);
  expect((await page.request.get("/api/export/time")).status()).toBe(200);
  await pc.close();
});

test("adding an employee with an email already in use fails and leaves that account untouched", async ({ browser }) => {
  const chanda = await uidOf(CHANDA);
  const before = await docs("users").then((rows) => rows.find((row) => row.id === chanda)!);
  const pc = await computer(browser);
  const page = await signIn(pc, ADMIN);
  await page.goto("/team/new");
  await page.locator("input[name=displayName]").fill("Duplicate Person");
  await page.locator("input[name=email]").fill(CHANDA);
  await page.locator("input[name=password]").fill("Another-pass-123");
  await page.getByRole("button", { name: "Create employee account" }).click();
  await expect(page.getByText(/already uses that email address/i).first()).toBeVisible();
  await expect(page).toHaveURL(/\/team\/new/);
  const after = await docs("users").then((rows) => rows.find((row) => row.id === chanda)!);
  expect(after.displayName).toBe(before.displayName);
  expect(after.role).toBe("employee");
  expect((await docs("users")).filter((row) => row.email === CHANDA)).toHaveLength(1);
  await pc.close();
});
