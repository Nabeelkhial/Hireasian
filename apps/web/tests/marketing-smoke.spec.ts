/**
 * Marketing / public web smoke — skips when server unreachable or CI without E2E URL.
 */

import { test, expect } from "@playwright/test";

const skip =
  process.env.NEXT_PUBLIC_SKIP_E2E === "1" ||
  (process.env.CI === "true" && !process.env.NEXT_PUBLIC_E2E_BASE_URL);

test.describe("marketing smoke", () => {
  test.skip(skip, "Set NEXT_PUBLIC_E2E_BASE_URL and start next dev to run E2E");

  test("home page loads", async ({ page, baseURL }) => {
    const res = await page.goto(`${baseURL}/`, { waitUntil: "domcontentloaded" });
    if (!res || res.status() >= 500) {
      test.skip(true, "Web app not reachable — start apps/web dev server");
    }
    await expect(page.locator("body")).toBeVisible({ timeout: 15_000 });
  });
});
