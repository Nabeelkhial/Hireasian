import { describe, expect, it } from "vitest";
import { lastSevenDays } from "./week";

describe("lastSevenDays", () => {
  it("buckets timestamps into the 7 days ending today", () => {
    const now = new Date(2026, 11, 9, 15);
    const r = lastSevenDays(
      [new Date(2026, 11, 9, 9).toISOString(), new Date(2026, 11, 3, 9).toISOString(), new Date(2026, 11, 1).toISOString(), null],
      now,
    );
    expect(r.counts).toEqual([1, 0, 0, 0, 0, 0, 1]);
    expect(r.total).toBe(2);
    expect(r.labels).toHaveLength(7);
  });
});
