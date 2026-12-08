import { describe, expect, it } from "vitest";
import { fontSizes, radii } from "./type";

describe("numeric token scales", () => {
  it("parses the CSS tokens into RN numbers", () => {
    expect(fontSizes.body).toBe(15);
    expect(fontSizes.heading).toBe(20);
    expect(radii.sm).toBe(8);
    expect(radii.tag).toBe(999);
    for (const v of [...Object.values(fontSizes), ...Object.values(radii)]) expect(Number.isFinite(v)).toBe(true);
  });
});
