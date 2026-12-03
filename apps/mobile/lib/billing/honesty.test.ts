import { describe, expect, it } from "vitest";
import {
  allowQaEntitlements,
  paywallModeLabel,
  paywallPrimaryCtaLabel,
  purchasesAvailable,
  storeBillingEnabled,
} from "./honesty";

describe("billing honesty", () => {
  it("storeBillingEnabled is false without EXPO_PUBLIC_STORE_BILLING", () => {
    expect(storeBillingEnabled()).toBe(false);
  });

  it("paywallModeLabel never hard-codes US$9.99", () => {
    const label = paywallModeLabel();
    expect(label.toLowerCase()).not.toContain("us$9.99");
    expect(label.length).toBeGreaterThan(10);
  });

  it("allowQaEntitlements is boolean", () => {
    expect(typeof allowQaEntitlements()).toBe("boolean");
  });

  it("purchasesAvailable mirrors QA or store flags", () => {
    expect(purchasesAvailable()).toBe(storeBillingEnabled() || allowQaEntitlements());
  });

  it("primary CTA is honest when purchases unavailable", () => {
    const label = paywallPrimaryCtaLabel();
    if (!purchasesAvailable()) {
      expect(label.toLowerCase()).toContain("browsing");
    } else {
      expect(label.toLowerCase()).toContain("yearly");
    }
  });
});
