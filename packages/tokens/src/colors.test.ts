import { describe, it, expect } from "vitest";
import { colors } from "./colors";

describe("colors", () => {
  it("matches design tokens", () => {
    expect(colors.ink).toBe("#14171A");
    expect(colors.jade).toBe("#0F7A5C");
    expect(colors.paper).toBe("#F6F4EF");
  });
});
