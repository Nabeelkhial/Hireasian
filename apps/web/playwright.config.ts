import { defineConfig } from "@playwright/test";

/**
 * Optional employer smoke — skips when NEXT_PUBLIC_E2E_BASE_URL is unset
 * or the dev server is not running (documented in tests/employer-smoke.spec.ts).
 */
export default defineConfig({
  testDir: "./tests",
  timeout: 30_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: process.env.NEXT_PUBLIC_E2E_BASE_URL || "http://127.0.0.1:3000",
    trace: "off",
  },
});