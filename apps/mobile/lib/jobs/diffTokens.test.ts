import { describe, expect, it } from "vitest";
import { computeLocalDiff, resolveDiffTokens, tokenize } from "./diffTokens";

describe("tokenize", () => {
  it("splits words, whitespace and punctuation", () => {
    expect(tokenize("Built APIs, fast.")).toEqual(["Built", " ", "APIs", ",", " ", "fast", "."]);
    expect(tokenize(null)).toEqual([]);
  });
});

describe("computeLocalDiff", () => {
  it("returns a single equal token for identical text", () => {
    expect(computeLocalDiff("Led a team", "Led a team")).toEqual([
      { op: "equal", text: "Led a team" },
    ]);
  });

  it("marks inserted words", () => {
    const d = computeLocalDiff("Built APIs", "Built scalable APIs");
    expect(d.some((t) => t.op === "insert" && t.text.includes("scalable"))).toBe(true);
    expect(d.some((t) => t.op === "delete")).toBe(false);
  });

  it("marks deleted words", () => {
    const d = computeLocalDiff("Built many APIs", "Built APIs");
    expect(d.some((t) => t.op === "delete" && t.text.includes("many"))).toBe(true);
    expect(d.some((t) => t.op === "insert")).toBe(false);
  });

  it("puts delete before insert on replacement and round-trips both sides", () => {
    const original = "Managed Python services";
    const proposed = "Owned Python services";
    const d = computeLocalDiff(original, proposed);
    const iDel = d.findIndex((t) => t.op === "delete");
    const iIns = d.findIndex((t) => t.op === "insert");
    expect(iDel).toBeGreaterThanOrEqual(0);
    expect(iDel).toBeLessThan(iIns);
    expect(d.filter((t) => t.op !== "insert").map((t) => t.text).join("")).toBe(original);
    expect(d.filter((t) => t.op !== "delete").map((t) => t.text).join("")).toBe(proposed);
  });

  it("handles empty inputs", () => {
    expect(computeLocalDiff("", "")).toEqual([]);
    expect(computeLocalDiff("", "New")).toEqual([{ op: "insert", text: "New" }]);
    expect(computeLocalDiff("Old", undefined)).toEqual([{ op: "delete", text: "Old" }]);
  });
});

describe("resolveDiffTokens", () => {
  it("prefers server tokens", () => {
    const server = [{ op: "equal" as const, text: "x" }];
    expect(resolveDiffTokens(server, "a", "b")).toBe(server);
    expect(resolveDiffTokens([], "a", "b").length).toBeGreaterThan(0);
  });
});
