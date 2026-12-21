import { expect, test } from "@playwright/test";

const ROUTES_TO_CHECK = [
  "/",
  "/login",
  "/register",
  "/onboarding",
  "/today",
  "/calendar",
  "/together",
  "/partner/today",
  "/partner/cycle",
];

test("renders landing page with brand, disclaimer, and no horizontal overflow", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Love in every phase/i })).toBeVisible();
  await expect(page.getByText(/not intended for diagnosis/i)).toBeVisible();

  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(hasOverflow).toBe(false);
});

test("personal & partner shells render preview banner, permission badge, and no overflow", async ({
  page,
}) => {
  for (const route of ROUTES_TO_CHECK) {
    await page.goto(route);
    await expect(page.locator("main")).toBeVisible();
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasOverflow, `Horizontal overflow detected on ${route}`).toBe(false);
  }

  await page.goto("/today");
  await expect(page.getByText("Synthetic Preview — Not Real Health Data")).toBeVisible();

  await page.goto("/partner/today");
  await expect(page.getByText(/Shared with permission/i).first()).toBeVisible();
  await expect(page.getByText(/ovulation dates/i)).toBeVisible();
});

test("api health returns ok with no-store header", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const body = await response.json();
  expect(body.status).toBe("ok");
});

test("login and register render Continue with Google and handle cancelled OAuth gracefully", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: /Continue with Google/i })).toBeVisible();

  await page.goto("/login?error=oauth_cancelled");
  await expect(page.getByText(/Google sign-in was cancelled/i)).toBeVisible();

  await page.goto("/register");
  await expect(page.getByRole("button", { name: /Continue with Google/i })).toBeVisible();
});

test("unauthenticated private, together, and messaging endpoints fail closed with 401 no-store", async ({
  request,
}) => {
  for (const endpoint of [
    "/api/periods",
    "/api/predictions",
    "/api/logs",
    "/api/symptoms",
    "/api/insights",
    "/api/reminders",
    "/api/privacy/export",
    "/api/together/state",
    "/api/together/summary",
    "/api/together/notes",
    "/api/together/care-requests",
    "/api/notifications",
  ]) {
    const response = await request.get(endpoint);
    expect(response.status(), `${endpoint} should require auth`).toBe(401);
    expect(response.headers()["cache-control"]).toContain("no-store");
  }
});

test("privacy and safety notice renders cleanly with medical disclaimer", async ({
  page,
}) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: /How Luvia protects your privacy/i })).toBeVisible();
  await expect(page.getByText(/not intended for diagnosis/i)).toBeVisible();
});

test("service worker serves public-only manifest rules", async ({ request }) => {
  const sw = await request.get("/sw.js");
  expect(sw.status()).toBe(200);
  const text = await sw.text();
  expect(text).toContain('const PUBLIC_ASSETS = ["/manifest.webmanifest", "/icons/icon.svg"]');
});

test("UI refresh layouts hold zero overflow at 320, 360, 390, and 430px and support interactive controls", async ({
  page,
}) => {
  const widths = [320, 360, 390, 430];
  const refreshRoutes = ["/today", "/log", "/calendar", "/care", "/partner/today", "/partner/care"];

  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    for (const route of refreshRoutes) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Overflow on ${route} at ${width}px`).toBe(false);
    }
  }

  // Verify interactive wellness tiles and hydration quick-add at 360px
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/log");
  await page.getByRole("button", { name: "Calm" }).click();
  await expect(page.getByRole("button", { name: "Calm" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Light" }).click();
  await expect(page.getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "+ 150 ml" }).click();
  await expect(page.getByText("150 ml", { exact: true })).toBeVisible();
  const isWaterValid = await page
    .getByLabel(/Water \(ml\)/i)
    .evaluate((el) => (el as HTMLInputElement).checkValidity());
  expect(isWaterValid).toBe(true);

  // Verify calendar future-date guard
  await page.goto("/calendar");
  const nextMonthBtn = page.getByRole("button", { name: "Next month" });
  await nextMonthBtn.click();
  await page.getByRole("grid").getByRole("button").first().click();
  await expect(page.getByText(/Future dates are estimates only/i)).toBeVisible();
});
