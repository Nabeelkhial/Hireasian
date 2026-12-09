/**
 * Candidate plans. USD list prices; the store sheet shows the local-currency amount at
 * checkout. When IAP is wired, swap `usd` for the store's localized price per plan.
 */
export type PlanKey = "monthly" | "quarterly" | "yearly";

export const PLANS: Record<PlanKey, { name: string; months: number; usdCents: number; billed: string }> = {
  monthly: { name: "Monthly", months: 1, usdCents: 999, billed: "Billed monthly" },
  quarterly: { name: "Quarterly", months: 3, usdCents: 2499, billed: "US$24.99 every 3 months" },
  yearly: { name: "Yearly", months: 12, usdCents: 9999, billed: "US$99.99 every year" },
};

export const PLAN_ORDER: PlanKey[] = ["monthly", "quarterly", "yearly"];

/** Per-month price in cents, rounded to the cent. */
export function perMonthCents(plan: PlanKey): number {
  return Math.round(PLANS[plan].usdCents / PLANS[plan].months);
}

/** Saving vs paying monthly for the same months, whole percent. 0 for monthly. */
export function savePercent(plan: PlanKey): number {
  const full = PLANS.monthly.usdCents * PLANS[plan].months;
  return Math.round((1 - PLANS[plan].usdCents / full) * 100);
}

export const usd = (cents: number) => `US$${(cents / 100).toFixed(2)}`;
