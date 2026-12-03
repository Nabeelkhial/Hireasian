import { describe, it, expect } from "vitest";
import { colors, colorsDark, themeColors } from "./colors";
import { spring, duration } from "./motion";

describe("colors", () => {
  it("matches design tokens light", () => {
    expect(colors.ink).toBe("#14171A");
    expect(colors.jade).toBe("#0F7A5C");
    expect(colors.paper).toBe("#F6F4EF");
    expect(colors.surfaceElevated).toBe("#FFFFFF");
  });

  it("ships dark roles without replacing light defaults", () => {
    expect(colorsDark.paper).toBe("#0B0D12");
    expect(colorsDark.surface).toBe("#12161F");
    expect(colorsDark.surfaceElevated).toBe("#191F2C");
    expect(themeColors("dark").jade).toBe("#3FBF93");
    expect(themeColors("light").jade).toBe("#0F7A5C");
  });
});

describe("motion", () => {
  it("exposes parallax spring from ultimate design spec", () => {
    expect(spring.parallax.stiffness).toBe(180);
    expect(spring.parallax.damping).toBe(24);
    expect(duration.scoreSweep).toBe(650);
    expect(duration.stagger).toBe(35);
  });
});
