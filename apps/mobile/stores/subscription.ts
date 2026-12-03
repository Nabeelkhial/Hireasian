/** App Store / Play localized price — wired from IAP when available. Never hard-code US$9.99. */
export const PLUS_LOCALIZED_PRICE = "Price from App Store";

/**
 * Commercial targets (USD list). Display only via store-localized strings in production UI.
 * Do not present these as a live checkout price until IAP returns a localized amount.
 */
export const PLAN_PROPOSED_USD = {
  quarterly: 30,
  yearly: 99,
} as const;

export const PLAN_LINES = {
  quarterly: `Quarterly · ${PLUS_LOCALIZED_PRICE} · 10 applications a day`,
  yearly: `Yearly · ${PLUS_LOCALIZED_PRICE} · 10 applications a day`,
  diamond: `Diamond · ${PLUS_LOCALIZED_PRICE} · 50 applications a day`,
} as const;

export function plusPriceLine(): string {
  return `${PLUS_LOCALIZED_PRICE}. Cancel any time in your store account.`;
}
