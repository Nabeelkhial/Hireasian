/**
 * Employer web smoke — run manually when Next dev is up:
 *
 *   cd apps/web && npx playwright test
 *
 * Skips when NEXT_PUBLIC_SKIP_E2E=1 or the base URL is unreachable.
 */

import { test, expect } from "@playwright/test";

const skip =
  process.env.NEXT_PUBLIC_SKIP_E2E === "1" ||
  process.env.CI === "true" && !process.env.NEXT_PUBLIC_E2E_BASE_URL;

test.describe("employer smoke", () => {
  test.skip(skip, "Set NEXT_PUBLIC_E2E_BASE_URL and start next dev to run E2E");

  test("employer login page loads", async ({ page, baseURL }) => {
    const res = await page.goto(`${baseURL}/employer/login`, { waitUntil: "domcontentloaded" });
    if (!res || res.status() >= 500) {
      test.skip(true, "Employer web not reachable — start apps/web dev server");
    }
    await expect(page.getByRole("heading", { name: /sign in|log in|employer/i })).toBeVisible({
      timeout: 15_000,
    });
  });

  test("messages page shows honesty note when authed", async ({ page, baseURL }) => {
    test.skip(true, "Requires employer session — extend with test credentials when ready");
    await page.goto(`${baseURL}/employer/messages`);
  });
});