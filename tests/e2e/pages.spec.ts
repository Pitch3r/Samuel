import { expect, test } from "@playwright/test";
import { site } from "@/config/site";

const DASHES = /[–—]/;

async function sitemapPaths(request: import("@playwright/test").APIRequestContext) {
  const xml = await (await request.get("/sitemap.xml")).text();
  return Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => new URL(match[1]).pathname);
}

test("every page in the sitemap renders cleanly", async ({ page, request }) => {
  test.setTimeout(300_000);
  const paths = await sitemapPaths(request);
  expect(paths.length).toBeGreaterThan(25);

  for (const path of paths) {
    const errors: string[] = [];
    const onError = (error: Error) => errors.push(error.message);
    const onConsole = (message: import("@playwright/test").ConsoleMessage) => {
      if (message.type() === "error") errors.push(message.text());
    };
    page.on("pageerror", onError);
    page.on("console", onConsole);

    const response = await page.goto(path, { waitUntil: "load" });
    expect.soft(response?.status(), path).toBe(200);
    await expect.soft(page.locator("h1").first(), path).toBeVisible();

    const { text, title, description, overflow } = await page.evaluate(() => ({
      text: document.body.innerText,
      title: document.title,
      description: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
      // clientWidth stays at the device width even when a mobile browser zooms out to fit overflowing content.
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    expect.soft(DASHES.test(text), `${path} body contains a dash`).toBe(false);
    expect.soft(DASHES.test(title + description), `${path} metadata contains a dash`).toBe(false);
    expect.soft(title.length, `${path} title`).toBeGreaterThan(10);
    expect.soft(description.length, `${path} description is too short`).toBeGreaterThan(70);
    expect.soft(description.length, `${path} description is too long`).toBeLessThanOrEqual(170);
    expect.soft(overflow, `${path} scrolls horizontally`).toBeLessThanOrEqual(1);
    expect.soft(errors, `${path} console errors`).toEqual([]);

    page.off("pageerror", onError);
    page.off("console", onConsole);
  }
});

test.describe("before scripts run", () => {
  test.use({ javaScriptEnabled: false });

  test("the calculator chart does not make the page wider than a phone", async ({ page }) => {
    await page.goto("/tools/sample-size-calculator");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe("on the narrowest phones", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  // The page-wide check above misses text that spills out of a card or is cut off at the edge of the screen.
  test("email addresses wrap inside their boxes and never split a word", async ({ page }) => {
    for (const path of ["/", "/contact", "/start-a-project", "/pulseresearch", "/privacy", "/terms", "/newsletter/unsubscribe", "/newsletter/unsubscribed"]) {
      await page.goto(path);
      const { shown, broken } = await page.evaluate((emails) => {
        const shown = Array.from(document.querySelectorAll("a, span")).filter(
          (el) => emails.includes(el.textContent ?? "") && !el.querySelector(":not(wbr)") && el.checkVisibility(),
        );
        const broken = shown.filter((el) => {
          let box = el.parentElement!;
          while (getComputedStyle(box).display.startsWith("inline")) box = box.parentElement!;
          const edge = box.getBoundingClientRect().right - parseFloat(getComputedStyle(box).paddingRight);
          return Array.from(el.childNodes)
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .some((node) => {
              const range = document.createRange();
              range.selectNodeContents(node);
              const lines = range.getClientRects();
              return lines.length > 1 || lines[0].right > edge + 1;
            });
        });
        return { shown: shown.length, broken: broken.length };
      }, [site.contact.email, site.group.pulse.email] as string[]);
      expect.soft(shown, `${path} shows an email address`).toBeGreaterThan(0);
      expect.soft(broken, `${path} breaks an email address`).toBe(0);
    }
  });
});

test("the home page starts cleanly for visitors who prefer reduced motion", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "load" });
  // Clicking a stage only works once the page's scripts have started.
  await page.getByRole("tab", { name: "Design" }).click();
  await expect(page.getByRole("tab", { name: "Design" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Pause the example" })).toBeHidden();
  expect(errors).toEqual([]);
});

test("unknown pages show the branded 404", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("did not make it into the sample");
  await expect(page.getByRole("link", { name: "Back to the home page" })).toBeVisible();
});

test("search engines get a sitemap, robots rules and social images", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  expect(robots).toContain("Sitemap:");
  const og = await request.get("/opengraph-image");
  expect(og.status()).toBe(200);
  expect(og.headers()["content-type"]).toContain("image/png");
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.theme_color).toBe("#0B2447");
});

test("main navigation works", async ({ page, isMobile }) => {
  await page.goto("/");
  if (isMobile) {
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Sectors" }).click();
  } else {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Sectors" }).click();
  }
  await expect(page).toHaveURL(/\/sectors$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("sectors that shape Zambia");
});

test("the header stays hidden while you scroll down, however slowly, and returns when you scroll up", async ({ page }) => {
  await page.goto("/");
  const header = page.getByRole("banner");
  // Scrolls a set number of pixels per frame. Small steps are how the tail of a mouse wheel or trackpad flick arrives.
  const scrollInSteps = (step: number, frames: number) =>
    page.evaluate(
      async ([step, frames]) => {
        for (let i = 0; i < frames; i++) {
          window.scrollBy({ top: step, behavior: "instant" });
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
      },
      [step, frames] as const,
    );

  await scrollInSteps(40, 25);
  await expect(header).toHaveClass(/-translate-y-full/);
  await scrollInSteps(2, 30);
  await expect(header).toHaveClass(/-translate-y-full/);
  await scrollInSteps(-2, 10);
  await expect(header).not.toHaveClass(/-translate-y-full/);
});
