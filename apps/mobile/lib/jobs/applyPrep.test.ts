import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {},
  apiDelete: vi.fn(),
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
}));

import { apiGet, apiPost } from "@/lib/api";
import { deriveApplyPrep, loadApplyPrep, UNAVAILABLE_APPLY_PREP } from "./applyPrep";
import type { JsriAnalysis } from "./resumeAnalysis";
import type { JobResumeVersion } from "./resumeTailoring";

const analysis: JsriAnalysis = {
  snapshot_id: "s1",
  application_readiness: { state: "needs_clarification" },
  gaps: [
    { requirement_id: "r1", display_name: "Kubernetes", priority: "mandatory", classification: "no_evidence_found" },
    { requirement_id: "r2", display_name: "Go", priority: "preferred", classification: "no_evidence_found" },
    { requirement_id: "r3", display_name: "Docker", priority: "mandatory", classification: "partial_evidence" },
    { requirement_id: "r4", display_name: "Vienna, Austria", priority: "mandatory", kind: "location", classification: "no_evidence_found" },
  ],
};

const version: JobResumeVersion = {
  version_id: "v1",
  status: "draft",
  suggestions: [
    { suggestion_id: "a", status: "pending", requires_input: true },
    { suggestion_id: "b", status: "pending", muted: true },
    { suggestion_id: "c", status: "pending" },
    { suggestion_id: "d", status: "reject" },
  ],
};

describe("deriveApplyPrep", () => {
  it("returns unavailable when nothing loaded", () => {
    expect(deriveApplyPrep({ analysis: null, version: null })).toEqual(UNAVAILABLE_APPLY_PREP);
  });

  it("derives readiness and mandatory gaps only", () => {
    const p = deriveApplyPrep({ analysis, version: null });
    expect(p.readiness).toBe("needs_clarification");
    expect(p.mandatoryGaps.map((g) => g.display_name)).toEqual(["Kubernetes"]);
    expect(p.status).toBe("partial");
  });

  it("excludes muted suggestions from pending and flags needsInput", () => {
    const p = deriveApplyPrep({ analysis, version });
    expect(p.pending.map((s) => s.suggestion_id)).toEqual(["a", "c"]);
    expect(p.needsInput.map((s) => s.suggestion_id)).toEqual(["a"]);
    expect(p.status).toBe("ready");
  });

  it("uses master until the candidate accepts something", () => {
    expect(deriveApplyPrep({ analysis, version }).resumeChoice).toBe("master");
    const accepted = {
      ...version,
      suggestions: [...(version.suggestions ?? []), { suggestion_id: "e", status: "accept" }],
    };
    const p = deriveApplyPrep({ analysis, version: accepted });
    expect(p.resumeChoice).toBe("version");
    expect(p.versionId).toBe("v1");
    expect(p.tailored).toBe(true);
  });

  it("treats an approved version as tailored", () => {
    expect(deriveApplyPrep({ analysis: null, version: { ...version, status: "approved" } }).resumeChoice).toBe(
      "version",
    );
  });

  it("falls back to requirements when gaps are absent and maps unknown readiness", () => {
    const p = deriveApplyPrep({
      analysis: {
        snapshot_id: "s2",
        application_readiness: { state: "unknown" },
        requirements: [
          { requirement_id: "q1", priority: "mandatory", display_name: "SQL", mapping: { classification: "no_evidence_found" } },
          { requirement_id: "q2", priority: "mandatory", display_name: "Python", mapping: { classification: "demonstrated_employment" } },
        ],
      },
      version: null,
    });
    expect(p.readiness).toBe("unknown");
    expect(p.mandatoryGaps.map((g) => g.display_name)).toEqual(["SQL"]);
  });
});

describe("loadApplyPrep", () => {
  beforeEach(() => {
    vi.mocked(apiGet).mockReset();
    vi.mocked(apiPost).mockReset();
  });

  it("loads both sources in parallel", async () => {
    vi.mocked(apiGet).mockResolvedValue({ data: analysis });
    vi.mocked(apiPost).mockResolvedValue({ data: version });
    const p = await loadApplyPrep("job1");
    expect(p.status).toBe("ready");
    expect(apiGet).toHaveBeenCalledWith("/api/v1/jobs/job1/resume-analysis/v2");
    expect(apiPost).toHaveBeenCalledWith("/api/v1/jobs/job1/resume-versions", { force_new: false });
  });

  it("never throws: both failing → unavailable", async () => {
    vi.mocked(apiGet).mockRejectedValue(new Error("boom"));
    vi.mocked(apiPost).mockRejectedValue(new Error("boom"));
    await expect(loadApplyPrep("job1")).resolves.toEqual(UNAVAILABLE_APPLY_PREP);
  });

  it("one failing → partial", async () => {
    vi.mocked(apiGet).mockRejectedValue(new Error("boom"));
    vi.mocked(apiPost).mockResolvedValue({ data: version });
    const p = await loadApplyPrep("job1");
    expect(p.status).toBe("partial");
    expect(p.readiness).toBe("unavailable");
    expect(p.pending.length).toBe(2);
  });

  it("lists only skills as missing skills, not a job's location", () => {
    const names = deriveApplyPrep({ analysis, version: null }).mandatoryGaps.map((g) => g.display_name);
    expect(names).not.toContain("Vienna, Austria");
  });
});
