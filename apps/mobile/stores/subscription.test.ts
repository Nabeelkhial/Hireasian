import { describe, expect, it } from "vitest";
import { perMonthCents, savePercent, usd } from "./subscription";

describe("plan pricing", () => {
  it("shows the per-month number for each plan", () => {
    expect(usd(perMonthCents("monthly"))).toBe("US$9.99");
    expect(usd(perMonthCents("quarterly"))).toBe("US$8.33");
    expect(usd(perMonthCents("yearly"))).toBe("US$8.33");
  });
  it("computes savings vs monthly", () => {
    expect(savePercent("monthly")).toBe(0);
    expect(savePercent("quarterly")).toBe(17);
    expect(savePercent("yearly")).toBe(17);
  });
});
