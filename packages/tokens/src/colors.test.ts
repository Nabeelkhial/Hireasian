import { describe, it, expect } from "vitest";
import { colors, colorsDark, themeColors } from "./colors";
import { spring, duration } from "./motion";

describe("colors", () => {
  it("matches design tokens light", () => {
    expect(colors.ink).toBe("#14171A");
    expect(colors.jade).toBe("#0F7A5C");
    expect(colors.paper).toBe("#F5F5F3");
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

describe("text contrast (WCAG AA 4.5:1)", () => {
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const pairs: Array<[string, string]> = [
    ...["ink", "muted", "jade", "danger"].flatMap((f) =>
      ["paper", "surface", "surfaceElevated"].map((b) => [f, b] as [string, string])),
    ...["green", "amber", "red", "blue"].map((t) => [`on-tint-${t}`, `tint-${t}`] as [string, string]),
    ["paper", "ink"], ["surface", "jade"], ["paper", "jade"],
  ];
  for (const [mode, palette] of [["light", colors], ["dark", colorsDark]] as const) {
    it(`${mode}: every text/background pair passes`, () => {
      const p = palette as Record<string, string>;
      const failing = pairs.filter(([f, b]) => ratio(p[f], p[b]) < 4.5).map(([f, b]) => `${f} on ${b}`);
      expect(failing).toEqual([]);
    });
  }
});
