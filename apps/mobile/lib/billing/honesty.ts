/**
 * Billing honesty helpers — store IAP is not wired.
 * Lab QA entitlements only when explicitly allowed.
 */

/** True when the app may call POST /entitlements/plan (lab/dev). */
export function allowQaEntitlements(): boolean {
  // Release builds never honor QA entitlements — even if EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS is set.
  if (typeof __DEV__ !== "undefined" && !__DEV__) return false;

  const flag = (process.env.EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS || "").trim().toLowerCase();
  if (flag === "1" || flag === "true" || flag === "yes") return true;
  if (flag === "0" || flag === "false" || flag === "no") return false;
  // Default: allow in Metro __DEV__ only.
  return typeof __DEV__ !== "undefined" ? Boolean(__DEV__) : false;
}

/** True when real store billing UI should be presented (future IAP). */
export function storeBillingEnabled(): boolean {
  const flag = (process.env.EXPO_PUBLIC_STORE_BILLING || "").trim().toLowerCase();
  return flag === "1" || flag === "true" || flag === "yes";
}

/** True when any paid path may be activated from this build. */
export function purchasesAvailable(): boolean {
  return storeBillingEnabled() || allowQaEntitlements();
}

export function paywallPrimaryCtaLabel(): string {
  if (storeBillingEnabled()) return "Continue with Yearly";
  if (allowQaEntitlements()) return "Activate Yearly (lab)";
  return "Continue browsing";
}

export function betaModeEnabled(): boolean {
  const flag = (process.env.EXPO_PUBLIC_BETA_MODE || "").trim().toLowerCase();
  return flag === "1" || flag === "true" || flag === "yes";
}

export function paywallModeLabel(): string {
  if (storeBillingEnabled()) {
    return "Prices and purchases come from the App Store or Google Play.";
  }
  if (allowQaEntitlements()) {
    return "Lab mode: selecting a plan activates a QA entitlement — not a real store purchase.";
  }
  if (betaModeEnabled()) {
    return "Beta Access: store checkout is off. Honest daily apply caps still apply — no fake prices or lab unlocks.";
  }
  return "Store billing is not connected in this build. You can browse jobs; preparing applications needs a real subscription when available.";
}

/** Short footer honesty for plan cards / success screens. */
export function purchaseHonestyLine(): string {
  if (storeBillingEnabled()) {
    return "Charged by the store. Cancel anytime in your store account.";
  }
  if (allowQaEntitlements()) {
    return "Lab entitlement only — no charge, no receipt.";
  }
  if (betaModeEnabled()) {
    return "Beta Access — no store charge in this build.";
  }
  return "Purchases unavailable until store billing is connected.";
}
