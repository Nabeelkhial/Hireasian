import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CANDIDATE_MOBILE_ROUTES,
  FORBIDDEN_EMPLOYER_MOBILE_ROUTE_PREFIXES,
  mobileRouteInventoryIsCandidateOnly,
} from "./mobile-routes";

function listAppFiles(dir: string, prefix = ""): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const full = join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    if (statSync(full).isDirectory()) {
      out.push(...listAppFiles(full, rel));
    } else if (/\.(tsx|ts|jsx|js)$/.test(name)) {
      out.push(rel.replace(/\\/g, "/"));
    }
  }
  return out;
}

describe("mobile route inventory", () => {
  it("marks the declared inventory as candidate-only", () => {
    expect(mobileRouteInventoryIsCandidateOnly()).toBe(true);
    expect(CANDIDATE_MOBILE_ROUTES).toContain("employer-web");
    expect(CANDIDATE_MOBILE_ROUTES).toContain("welcome");
  });

  it("does not register forbidden employer product prefixes", () => {
    const routes = CANDIDATE_MOBILE_ROUTES as readonly string[];
    for (const prefix of FORBIDDEN_EMPLOYER_MOBILE_ROUTE_PREFIXES) {
      expect(routes.some((r) => r === prefix || r.startsWith(`${prefix}/`))).toBe(false);
    }
  });

  it("filesystem under apps/mobile/app has no employer product screens", () => {
    const appRoot = join(__dirname, "../../app");
    const files = listAppFiles(appRoot);
    const forbidden = files.filter((f) => {
      const normalized = f.replace(/\\/g, "/").toLowerCase();
      if (normalized === "employer-web.tsx") return false;
      return (
        normalized.startsWith("employer/") ||
        normalized.includes("/employer/") ||
        FORBIDDEN_EMPLOYER_MOBILE_ROUTE_PREFIXES.some((p) =>
          normalized.startsWith(p.replace(/\//g, "/")),
        )
      );
    });
    expect(forbidden).toEqual([]);
  });
});

describe("candidate route registration", () => {
  it("registers payment-failed and no Emp* routes", () => {
    const routes = CANDIDATE_MOBILE_ROUTES as readonly string[];
    expect(routes).toContain("payment-failed");
    expect(routes.some((r) => /Emp[A-Z]\w*/.test(r))).toBe(false);
  });
});
