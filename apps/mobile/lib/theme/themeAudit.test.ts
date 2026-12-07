import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const APP_ROOT = join(__dirname, "../../app");
const FORBIDDEN_HEX = /#(?:fff|ffffff|f8fafc)\b/i;

function listTsx(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listTsx(full));
    else if (name.endsWith(".tsx")) out.push(full);
  }
  return out;
}

const screens = listTsx(APP_ROOT)
  .map((abs) => ({ abs, rel: relative(APP_ROOT, abs).replace(/\\/g, "/") }))
  .filter((f) => f.rel !== "+html.tsx");

describe("theme audit — apps/mobile/app", () => {
  it("finds route screens to audit", () => {
    expect(screens.length).toBeGreaterThan(10);
    expect(screens.map((s) => s.rel)).toContain("_layout.tsx");
  });

  it("has no light-locked hex literals (#fff / #ffffff / #f8fafc) in route screens", () => {
    const offenders = screens
      .filter((f) => FORBIDDEN_HEX.test(readFileSync(f.abs, "utf8")))
      .map((f) => f.rel);
    expect(offenders).toEqual([]);
  });

  it("every route screen uses useThemeColors / useThemedStyles or only renders DataState", () => {
    const missing = screens
      .filter((f) => {
        const src = readFileSync(f.abs, "utf8");
        if (/\buse(ThemeColors|ThemedStyles)\b/.test(src)) return false;
        // Screens with no styles of their own that render the themed DataState are themed too.
        return !(/<DataState\b/.test(src) && !/StyleSheet|style=/.test(src));
      })
      .map((f) => f.rel);
    expect(missing).toEqual([]);
  });
});
