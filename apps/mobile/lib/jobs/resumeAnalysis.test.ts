import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  apiDelete: vi.fn(),
  apiGet: vi.fn(),
  apiPost: vi.fn(),
}));

import { apiDelete, apiPost } from "@/lib/api";

import {
  classificationLabel,
  bucketByPriority,
  currentKeywordCoverage,
  formatCoverageFraction,
  groupRequirements,
  isMissingRequirement,
  projectedKeywordCoverage,
  muteImprovement,
  unmuteImprovement,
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

describe("improvement mute", () => {
  it("POSTs mute and returns the updated analysis", async () => {
    vi.mocked(apiPost).mockResolvedValueOnce({
      data: { snapshot_id: "s1", improvements: [{ improvement_id: "i/1", muted: true }] },
    });
    const a = await muteImprovement("job1", "i/1");
    expect(apiPost).toHaveBeenCalledWith(
      "/api/v1/jobs/job1/resume-analysis/v2/improvements/i%2F1/mute",
      {},
    );
    expect(a.improvements?.[0].muted).toBe(true);
  });

  it("DELETEs mute on unmute", async () => {
    vi.mocked(apiDelete).mockResolvedValueOnce({ data: { snapshot_id: "s1" } });
    await unmuteImprovement("job1", "i1");
    expect(apiDelete).toHaveBeenCalledWith(
      "/api/v1/jobs/job1/resume-analysis/v2/improvements/i1/mute",
    );
  });
});

describe("priority buckets", () => {
  it("maps mandatory/preferred/other to Critical/Bonus/Nice", () => {
    const reqs: JsriRequirement[] = [
      { requirement_id: "1", priority: "mandatory" },
      { requirement_id: "2", priority: "preferred" },
      { requirement_id: "3", priority: "responsibility" },
      { requirement_id: "4" },
    ];
    const b = bucketByPriority(reqs);
    expect(b.critical.map((r) => r.requirement_id)).toEqual(["1"]);
    expect(b.bonus.map((r) => r.requirement_id)).toEqual(["2"]);
    expect(b.nice.map((r) => r.requirement_id)).toEqual(["3", "4"]);
    expect(bucketByPriority(undefined).critical).toEqual([]);
  });

  it("detects missing requirements", () => {
    expect(isMissingRequirement({ requirement_id: "1", mapping: { classification: "no_evidence_found" } })).toBe(true);
    expect(isMissingRequirement({ requirement_id: "1", mapping: { classification: "demonstrated_project" } })).toBe(false);
    expect(isMissingRequirement({ requirement_id: "1" })).toBe(false);
  });
});

describe("keyword coverage", () => {
  const block = { denominator: 4, demonstrated_fraction: 0.25, claimed_fraction: 0.25 };
  it("sums demonstrated + claimed", () => {
    expect(currentKeywordCoverage(block)).toBe(0.5);
    expect(currentKeywordCoverage({ denominator: 0 })).toBeNull();
    expect(currentKeywordCoverage(undefined)).toBeNull();
  });
  it("projects only from items the candidate said they have, capped at 100%", () => {
    expect(projectedKeywordCoverage(block, 1)).toBe(0.75);
    expect(projectedKeywordCoverage(block, 0)).toBe(0.5);
    expect(projectedKeywordCoverage(block, 99)).toBe(1);
    expect(projectedKeywordCoverage({ denominator: 0 }, 1)).toBeNull();
  });
});
