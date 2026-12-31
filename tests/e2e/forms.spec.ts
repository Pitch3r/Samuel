import { expect, test } from "@playwright/test";

test("contact form validates, then sends", async ({ page }) => {
  await page.goto("/contact");
  const main = page.getByRole("main");
  await main.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Please enter your name.")).toBeVisible();
  await expect(page.getByText("Please agree to the privacy notice so that we can reply.")).toBeVisible();

  await main.getByLabel("Your name").fill("Chanda Mwila");
  await main.getByLabel("Email address").fill("chanda@example.com");
  await main.getByLabel("What is your enquiry about?").selectOption("Request a proposal");
  await main.getByLabel("Your message").fill("We need a customer satisfaction survey across Lusaka and the Copperbelt.");
  await main.getByLabel(/I agree that Primeresearch/).check();
  await main.getByRole("button", { name: "Send message" }).click();

  await expect(page.getByText("Thank you. Your message is with us.")).toBeVisible();
  await expect(page.getByText(/PRC-\d{4}-[A-Z0-9]{5}/)).toBeVisible();
});

test("newsletter sign-up in the footer", async ({ page }) => {
  await page.goto("/about");
  const form = page.locator("footer form");
  await form.getByLabel("Email address").fill("reader@example.com");
  await form.getByRole("button", { name: "Subscribe" }).click();
  await expect(page.locator("footer").getByText(/You are subscribed/)).toBeVisible();
});

test("unsubscribe links ask first, so mail scanners cannot unsubscribe anyone", async ({ page, request }) => {
  // Opening the link only redirects to a confirmation page, with an address relative to the site.
  const opened = await request.get("/api/newsletter/unsubscribe?token=sample-token", { maxRedirects: 0 });
  expect(opened.status()).toBe(303);
  expect(opened.headers()["location"]).toBe("/newsletter/unsubscribe?token=sample-token");

  await page.goto("/newsletter/unsubscribe?token=sample-token");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Unsubscribe from our newsletter?");
  await page.getByRole("button", { name: "Unsubscribe" }).click();
  // The token is made up, so the confirmation reports that no subscription matched.
  await expect(page).toHaveURL(/\/newsletter\/unsubscribed\?status=invalid$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We could not find that subscription.");
});

test("sample size calculator computes and explains results", async ({ page }) => {
  await page.goto("/tools/sample-size-calculator");
  await page.getByLabel("Margin of error value").fill("3");
  await expect(page.getByText("1,068", { exact: true }).first()).toBeVisible();

  await page.getByRole("tab", { name: "Margin of error" }).click();
  await page.getByLabel("Completed interviews value").fill("1067");
  await expect(page.getByText("±3.0").first()).toBeVisible();

  await page.goto("/tools/sample-size-calculator?e=2&c=95");
  await expect(page.getByText("2,401", { exact: true }).first()).toBeVisible();
});

test("study finder leads into a pre-filled proposal wizard that submits", async ({ page }) => {
  const main = page.getByRole("main");
  await page.goto("/");
  await page.locator("#study-finder").scrollIntoViewIfNeeded();
  await main.getByRole("radio", { name: "Evaluate a programme" }).click();
  await expect(page.getByRole("heading", { name: "Baseline and impact evaluation" })).toBeVisible();
  await page.getByRole("link", { name: "Plan this study" }).click();
  await expect(page).toHaveURL(/start-a-project\?goal=evaluate-programme/);

  // Step 1 arrives pre-filled from the study finder.
  await expect(page.getByRole("radio", { name: "Evaluate a programme" })).toHaveAttribute("aria-checked", "true");
  await main.getByRole("button", { name: "Continue" }).click();

  // Step 2 requires a decision.
  await main.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Please describe the decision in a sentence or two.")).toBeVisible();
  await main.getByLabel("The decision").fill("Whether to scale our maternal health programme to two more districts next year.");
  await main.getByRole("button", { name: "Continue" }).click();

  // Step 3: scope.
  await main.getByRole("checkbox", { name: "Eastern" }).click();
  await main.getByRole("radio", { name: "1 to 3 months" }).click();
  await main.getByRole("radio", { name: "NGO or development partner" }).click();
  await main.getByRole("button", { name: "Continue" }).click();

  // Step 4: contact details.
  await main.getByLabel("Full name").fill("Mutale Banda");
  await main.getByLabel("Email address").fill("mutale@example.org");
  await main.getByLabel(/I agree that Primeresearch may use these details to prepare a proposal/).check();
  await main.getByRole("button", { name: "Continue" }).click();

  // Step 5: review and send.
  await expect(page.getByRole("heading", { name: "Review your brief" })).toBeVisible();
  await expect(page.getByText("Whether to scale our maternal health programme")).toBeVisible();
  await main.getByRole("button", { name: "Send my brief" }).click();
  await expect(page.getByText("Thank you. Your brief is with us.")).toBeVisible();
});

test("picking a study goal does not move the cards under the pointer", async ({ page }) => {
  await page.goto("/");
  const finder = page.locator("#study-finder");
  const card = finder.getByRole("radio", { name: "Get support with my thesis or paper" });
  await card.scrollIntoViewIfNeeded();
  // Where the card sits inside its column, so nothing elsewhere on the page can affect the measurement.
  const offset = () => card.evaluate((el) => Math.round(el.getBoundingClientRect().top - el.parentElement!.getBoundingClientRect().top));
  const before = await offset();
  await card.click();
  await expect(finder.getByRole("link", { name: "Contact PulseResearch" })).toBeVisible();
  expect(await offset()).toBe(before);
});

test("training enquiry pre-selects the chosen course", async ({ page }) => {
  await page.goto("/training");
  const main = page.getByRole("main");
  await page
    .getByRole("listitem")
    .filter({ hasText: "Data analysis with SPSS" })
    .getByRole("button", { name: "Enquire about this course" })
    .click();
  await expect(main.locator("#course")).toHaveValue("data-analysis-spss");
  await main.getByLabel("Participants").fill("12");
  await main.getByRole("radio", { name: "Live online" }).click();
  await main.getByLabel("Your name").fill("Grace Phiri");
  await main.getByLabel("Email address").fill("grace@example.com");
  await main.getByLabel(/I agree that Primeresearch may use these details to respond/).check();
  await main.getByRole("button", { name: "Send training enquiry" }).click();
  await expect(page.getByText("Thank you. We will be in touch.")).toBeVisible();
});

test("field network application", async ({ page }) => {
  await page.goto("/careers");
  const main = page.getByRole("main");
  await main.getByLabel("Role you are applying for").selectOption("Enumerator / field interviewer");
  await main.getByRole("checkbox", { name: "Lusaka" }).click();
  await main.getByRole("checkbox", { name: "Nyanja" }).click();
  await main.getByLabel("Highest qualification").selectOption("Bachelor's degree");
  await main.getByLabel("Research or fieldwork experience").selectOption("1 to 3 years");
  await main.getByLabel("Tell us about your experience").fill("I have conducted household interviews on two national surveys using KoboToolbox.");
  await main.getByLabel("Full name").fill("Joseph Tembo");
  await main.getByLabel("Email address").fill("joseph@example.com");
  await main.getByLabel("Phone or WhatsApp").fill("0977 000 000");
  await main.getByLabel(/I agree that Primeresearch may keep these details/).check();
  await main.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByText("Thank you for applying.")).toBeVisible();
});

test("academic enquiries are routed to PulseResearch", async ({ page }) => {
  const main = page.getByRole("main");
  await page.goto("/");
  await page.locator("#study-finder").scrollIntoViewIfNeeded();
  await main.getByRole("radio", { name: "Get support with my thesis or paper" }).click();
  await main.getByRole("link", { name: "Contact PulseResearch" }).click();
  await expect(page).toHaveURL(/\/pulseresearch#contact$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("PulseResearch");

  await page.goto("/contact?enquiry=academic");
  await expect(main.getByLabel("What is your enquiry about?")).toHaveValue("Academic support (PulseResearch)");
  await main.getByLabel("Your name").fill("Natasha Zulu");
  await main.getByLabel("Email address").fill("natasha@example.com");
  await main.getByLabel("Your message").fill("I need help choosing the right statistical test for my dissertation.");
  await main.getByLabel(/I agree that Primeresearch/).check();
  await main.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Thank you. Your message is with us.")).toBeVisible();
});

test.describe("before a page's script has arrived", () => {
  test.use({ javaScriptEnabled: false });

  test("no form can be sent, so an early press cannot lose an enquiry", async ({ page }) => {
    for (const address of ["/contact", "/training", "/careers"]) {
      await page.goto(address);
      const buttons = page.locator("main form button[type=submit], footer form button[type=submit]");
      await expect(buttons).toHaveCount(2);
      for (const button of await buttons.all()) await expect(button).toBeDisabled();
    }
  });
});
