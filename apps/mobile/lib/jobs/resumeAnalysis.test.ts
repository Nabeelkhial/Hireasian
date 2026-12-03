import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  apiGet: vi.fn(),
  apiPost: vi.fn(),
}));

import {
  classificationLabel,
  formatCoverageFraction,
  groupRequirements,
  type JsriRequirement,
} from "./resumeAnalysis";

describe("formatCoverageFraction", () => {
  it("never treats null as zero competence", () => {
    expect(formatCoverageFraction(null, 0)).toMatch(/not enough/i);
    expect(formatCoverageFraction(undefined)).toMatch(/not enough/i);
    expect(formatCoverageFraction(0.5, 4)).toBe("50%");
  });
});

describe("groupRequirements", () => {
  it("separates demonstrated, claimed, and missing", () => {
    const reqs: JsriRequirement[] = [
      {
        requirement_id: "1",
        display_name: "Python",
        mapping: { classification: "demonstrated_employment" },
      },
      {
        requirement_id: "2",
        display_name: "APIs",
        mapping: { classification: "explicitly_claimed" },
      },
      {
        requirement_id: "3",
        display_name: "Kubernetes",
        mapping: { classification: "no_evidence_found" },
      },
      {
        requirement_id: "4",
        display_name: "Django",
        mapping: { classification: "transferable_evidence" },
      },
    ];
    const g = groupRequirements(reqs);
    expect(g.demonstrated.map((r) => r.display_name)).toContain("Python");
    expect(g.claimed.map((r) => r.display_name)).toContain("APIs");
    expect(g.not_evidenced.map((r) => r.display_name)).toContain("Kubernetes");
    expect(g.transferable.map((r) => r.display_name)).toContain("Django");
  });
});

describe("classificationLabel", () => {
  it("uses colour-independent wording", () => {
    expect(classificationLabel("demonstrated_employment")).toMatch(/demonstrated/i);
    expect(classificationLabel("no_evidence_found")).toMatch(/no evidence/i);
  });
});
