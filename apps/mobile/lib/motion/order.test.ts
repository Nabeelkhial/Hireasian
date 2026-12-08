import { describe, expect, it } from "vitest";
import { applyOrder, countStep, moveItem, reorderWithin } from "./order";

describe("motion order helpers", () => {
  it("countStep eases and lands exactly", () => {
    expect(countStep(0, 10, 0)).toBe(0);
    expect(countStep(0, 10, 0.5)).toBe(9); // ease-out: most of the way at half time
    expect(countStep(0, 10, 1)).toBe(10);
    expect(countStep(10, 2, 1)).toBe(2);
    expect(countStep(0, 10, 7)).toBe(10);
  });

  it("moveItem moves and clamps", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(["a", "b", "c"], 1, 99)).toEqual(["a", "c", "b"]);
  });

  it("applyOrder puts new ids first, then stored order", () => {
    const items = [{ id: "n" }, { id: "a" }, { id: "b" }];
    expect(applyOrder(items, ["b", "a", "gone"]).map((j) => j.id)).toEqual(["n", "b", "a"]);
  });

  it("reorderWithin only reshuffles the section's slots", () => {
    expect(reorderWithin(["p1", "i1", "p2", "i2"], ["p2", "p1"])).toEqual(["p2", "i1", "p1", "i2"]);
  });
});
