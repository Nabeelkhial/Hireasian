import { afterEach, describe, expect, it, vi } from "vitest";

describe("billing honesty", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    delete (globalThis as { __DEV__?: boolean } & typeof globalThis).__DEV__;
  });

  it("storeBillingEnabled is false without EXPO_PUBLIC_STORE_BILLING", async () => {
    const { storeBillingEnabled } = await import("./honesty");
    expect(storeBillingEnabled()).toBe(false);
  });

  it("paywallModeLabel never hard-codes US$9.99", async () => {
    const { paywallModeLabel } = await import("./honesty");
    const label = paywallModeLabel();
    expect(label.toLowerCase()).not.toContain("us$9.99");
    expect(label.length).toBeGreaterThan(10);
  });

  it("allowQaEntitlements is false in release even when QA env flag is true", async () => {
    vi.stubEnv("EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS", "true");
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;
    const { allowQaEntitlements } = await import("./honesty");
    expect(allowQaEntitlements()).toBe(false);
  });

  it("allowQaEntitlements respects explicit QA off in dev", async () => {
    vi.stubEnv("EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS", "0");
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = true;
    const { allowQaEntitlements } = await import("./honesty");
    expect(allowQaEntitlements()).toBe(false);
  });

  it("allowQaEntitlements allows explicit QA on in dev only", async () => {
    vi.stubEnv("EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS", "yes");
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = true;
    const { allowQaEntitlements } = await import("./honesty");
    expect(allowQaEntitlements()).toBe(true);
  });

  it("purchasesAvailable mirrors QA or store flags", async () => {
    const { purchasesAvailable, storeBillingEnabled, allowQaEntitlements } = await import("./honesty");
    expect(purchasesAvailable()).toBe(storeBillingEnabled() || allowQaEntitlements());
  });

  it("primary CTA is honest when purchases unavailable", async () => {
    vi.stubEnv("EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS", "0");
    vi.stubEnv("EXPO_PUBLIC_STORE_BILLING", "0");
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;
    const { paywallPrimaryCtaLabel, purchasesAvailable } = await import("./honesty");
    const label = paywallPrimaryCtaLabel();
    if (!purchasesAvailable()) {
      expect(label.toLowerCase()).toContain("browsing");
      expect(label.toLowerCase()).not.toContain("lab");
      expect(label.toLowerCase()).not.toContain("activate");
    } else {
      expect(label.toLowerCase()).toContain("yearly");
    }
  });

  it("purchaseHonestyLine does not imply a charge when store billing is off", async () => {
    vi.stubEnv("EXPO_PUBLIC_STORE_BILLING", "0");
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;
    vi.stubEnv("EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS", "0");
    const { purchaseHonestyLine } = await import("./honesty");
    const line = purchaseHonestyLine().toLowerCase();
    expect(line).not.toContain("us$9.99");
    expect(line).toMatch(/unavailable|store/);
  });

  it("beta mode shows Beta Access copy without fake checkout", async () => {
    vi.stubEnv("EXPO_PUBLIC_BETA_MODE", "1");
    vi.stubEnv("EXPO_PUBLIC_STORE_BILLING", "0");
    vi.stubEnv("EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS", "0");
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;
    const { betaModeEnabled, paywallModeLabel, paywallPrimaryCtaLabel, purchaseHonestyLine } =
      await import("./honesty");
    expect(betaModeEnabled()).toBe(true);
    expect(paywallModeLabel().toLowerCase()).toContain("beta access");
    expect(paywallModeLabel().toLowerCase()).not.toContain("us$9.99");
    expect(paywallPrimaryCtaLabel().toLowerCase()).toContain("browsing");
    expect(purchaseHonestyLine().toLowerCase()).toContain("beta");
  });
});