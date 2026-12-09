import { expect, test } from "vitest";
import { autoApplyToast } from "./deck";

test("swipe toast reflects what the server did", () => {
  expect(autoApplyToast({ enqueued: true })).toBe("Applying for you. Track it in Applied");
  expect(autoApplyToast({ enqueued: false, handoff: true })).toMatch(/finish/);
  expect(autoApplyToast({ reason: "ineligible", policy: { reasons: ["country_not_eligible"] } })).toMatch(/country/);
  expect(autoApplyToast(null)).toBeUndefined();
  expect(autoApplyToast({ reason: "application_mode_assisted" })).toBeUndefined();
});
