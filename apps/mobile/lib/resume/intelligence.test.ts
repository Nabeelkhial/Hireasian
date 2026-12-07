import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => {
  class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  }
  return {
    ApiError,
    apiDelete: vi.fn(),
    apiGet: vi.fn(),
    apiPost: vi.fn(),
  };
});

import { ApiError, apiDelete, apiPost } from "@/lib/api";
import {
  formatScoreLabel,
  groupSkills,
  muteItem,
  unmuteItem,
  prioritisedRecommendations,
  scoreStatus,
  userFacingRiError,
  type RiAnalysis,
} from "./intelligence";

function sampleAnalysis(overrides: Partial<RiAnalysis> = {}): RiAnalysis {
  return {
    snapshot_id: "snap-1",
    created_at: "2026-12-02T12:00:00Z",
    engine_version: "ri-v2.1.0",
    ruleset_version: "rq-2.0.0",
    source_facts_revision: "sha256:abc",
    resume_quality: {
      score: 66,
      insufficient_evidence: false,
      dimensions: [
        {
          key: "content_completeness",
          score: 14,
          max: 20,
          explanation: "Sections present",
          recommendations: ["Add a project"],
        },
      ],
      recommendations: [
        {
          priority: 1,
          dimension: "achievement_specificity",
          problem: "achievement specificity",
          why: "Few quantified bullets",
          action: "Rewrite weak bullets with action + context + outcome you can substantiate — do not invent metrics",
        },
      ],
    },
    skills: {
      skills: [
        {
          skill_id: "ha_skill_python",
          display_name: "Python",
          bucket: "demonstrated",
          classifications: ["demonstrated_employment"],
          evidence: [{ supporting_text: "Built Python APIs." }],
          max_evidence_confidence: 0.8,
        },
        {
          skill_id: "ha_skill_react",
          display_name: "React",
          bucket: "claimed",
          classifications: ["explicitly_claimed"],
          needs_review: true,
          evidence: [{ supporting_text: "React, TypeScript" }],
        },
        {
          skill_id: "ha_skill_cybersecurity",
          display_name: "Cybersecurity",
          bucket: "supported_not_demonstrated",
          classifications: ["supported_certification"],
        },
        {
          skill_id: "ha_skill_rust",
          display_name: "Rust",
          bucket: "rejected_by_candidate",
          candidate_review: "rejected",
        },
        {
          skill_id: "ha_skill_figma",
          display_name: "Figma",
          bucket: "demonstrated",
          classifications: ["demonstrated_project"],
        },
      ],
      inferred_transferable: [
        {
          skill_id: "ha_skill_product_operations",
          display_name: "Product operations",
          note: "Inferred from CRM evidence",
        },
      ],
    },
    items_needing_review: [
      {
        type: "skill",
        skill_id: "ha_skill_react",
        display_name: "React",
        bucket: "claimed",
        reason: "Claimed or low-confidence",
      },
    ],
    ...overrides,
  };
}

describe("formatScoreLabel / scoreStatus", () => {
  it("never renders null as zero", () => {
    expect(formatScoreLabel(null, true)).toBe("Not enough information");
    expect(formatScoreLabel(null, false)).toBe("Not scored yet");
    expect(formatScoreLabel(undefined)).toBe("Not scored yet");
    expect(formatScoreLabel(0)).toBe("0 / 100");
    expect(formatScoreLabel(66.4)).toBe("66 / 100");
  });

  it("maps status bands without hireability language", () => {
    expect(scoreStatus(null, true)).toBe("insufficient");
    expect(scoreStatus(null, false)).toBe("unscored");
    expect(scoreStatus(20)).toBe("developing");
    expect(scoreStatus(55)).toBe("solid");
    expect(scoreStatus(80)).toBe("strong");
  });
});

describe("groupSkills", () => {
  it("groups demonstrated, claimed, supported, review, transferable, rejected", () => {
    const g = groupSkills(sampleAnalysis());
    expect(g.demonstrated_employment.map((s) => s.skill_id)).toContain("ha_skill_python");
    expect(g.demonstrated_project.map((s) => s.skill_id)).toContain("ha_skill_figma");
    expect(g.needs_review.map((s) => s.skill_id)).toContain("ha_skill_react");
    expect(g.supported.map((s) => s.skill_id)).toContain("ha_skill_cybersecurity");
    expect(g.rejected.map((s) => s.skill_id)).toContain("ha_skill_rust");
    expect(g.transferable.map((s) => s.skill_id)).toContain("ha_skill_product_operations");
  });

  it("handles empty analysis", () => {
    const g = groupSkills(null);
    expect(g.claimed).toEqual([]);
  });

  it("moves confirmed skills out of needs_review even when API still flags them", () => {
    const g = groupSkills(
      sampleAnalysis({
        skills: {
          skills: [
            {
              skill_id: "ha_skill_apis",
              display_name: "APIs",
              bucket: "claimed",
              classifications: ["explicitly_claimed"],
              needs_review: true,
              candidate_review: "confirmed",
            },
          ],
        },
        items_needing_review: [
          {
            type: "skill",
            skill_id: "ha_skill_apis",
            display_name: "APIs",
            bucket: "claimed",
          },
        ],
      }),
    );
    expect(g.needs_review.map((s) => s.skill_id)).not.toContain("ha_skill_apis");
    expect(g.claimed.map((s) => s.skill_id)).toContain("ha_skill_apis");
  });
});

describe("groupSkills muted bucket", () => {
  it("puts muted_items in the muted bucket, not needs_review", () => {
    const base = sampleAnalysis();
    const g = groupSkills({
      ...base,
      items_needing_review: [],
      muted_items: [
        { type: "skill", skill_id: "ha_skill_react", display_name: "React", bucket: "claimed" },
        {
          type: "transferable",
          skill_id: "ha_skill_product_operations",
          display_name: "Product operations",
        },
      ],
    });
    expect(g.muted.map((s) => s.skill_id).sort()).toEqual([
      "ha_skill_product_operations",
      "ha_skill_react",
    ]);
    expect(g.needs_review.map((s) => s.skill_id)).not.toContain("ha_skill_react");
    expect(g.transferable).toEqual([]);
  });

  it("keeps rejected skills rejected even if muted", () => {
    const g = groupSkills({
      ...sampleAnalysis(),
      muted_items: [{ skill_id: "ha_skill_rust", display_name: "Rust" }],
    });
    expect(g.rejected.map((s) => s.skill_id)).toContain("ha_skill_rust");
    expect(g.muted.map((s) => s.skill_id)).not.toContain("ha_skill_rust");
  });
});

describe("muteItem / unmuteItem", () => {
  it("POST and DELETE the item mute path", async () => {
    vi.mocked(apiPost).mockResolvedValueOnce({ data: { snapshot_id: "s1" } });
    vi.mocked(apiDelete).mockResolvedValueOnce({ data: { snapshot_id: "s1" } });
    await muteItem("ha skill/1");
    await unmuteItem("ha skill/1");
    expect(apiPost).toHaveBeenCalledWith(
      "/api/v1/me/resume-intelligence/v2/items/ha%20skill%2F1/mute",
      {},
    );
    expect(apiDelete).toHaveBeenCalledWith(
      "/api/v1/me/resume-intelligence/v2/items/ha%20skill%2F1/mute",
    );
  });
});

describe("prioritisedRecommendations", () => {
  it("uses API recommendations only", () => {
    const recs = prioritisedRecommendations(sampleAnalysis());
    expect(recs[0]?.action).toMatch(/do not invent metrics/i);
    expect(recs.length).toBeGreaterThan(0);
  });

  it("falls back to dimension recommendations", () => {
    const a = sampleAnalysis({
      resume_quality: {
        score: 50,
        dimensions: [
          {
            key: "role_project_clarity",
            score: 8,
            max: 15,
            explanation: "Roles present",
            recommendations: ["Use Title — Company · dates for each role"],
          },
        ],
        recommendations: [],
      },
    });
    const recs = prioritisedRecommendations(a);
    expect(recs[0]?.action).toMatch(/Title/);
  });
});

describe("userFacingRiError", () => {
  it("hides raw server failures", () => {
    expect(userFacingRiError(new ApiError(500, "Internal traceback"))).toMatch(/couldn’t analyse/i);
    expect(userFacingRiError(new ApiError(401, "Unauthorized"))).toMatch(/sign in/i);
    expect(userFacingRiError(new TypeError("Failed to fetch"))).toMatch(/network/i);
  });
});

describe("API path contracts", () => {
  it("documents the authenticated V2 surface used by the client", () => {
    // Keep in sync with lib/resume/intelligence.ts BASE usage.
    const paths = [
      "/api/v1/me/resume-intelligence/v2",
      "/api/v1/me/resume-intelligence/v2/analyze",
      "/api/v1/me/resume-intelligence/v2/skills/review",
    ];
    expect(paths.every((p) => p.startsWith("/api/v1/me/resume-intelligence/v2"))).toBe(true);
  });
});
