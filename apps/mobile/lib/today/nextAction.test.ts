import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {},
  apiDelete: vi.fn(),
  apiGet: vi.fn(),
  apiPost: vi.fn(),
}));

import type { RiAnalysis } from "@/lib/resume/intelligence";
import { deriveNextAction } from "./nextAction";

const ri = (score: number | null, action = "Add a quantified outcome you can substantiate"): RiAnalysis => ({
  snapshot_id: "s",
  resume_quality: {
    score,
    recommendations: [{ priority: 1, problem: "Few outcomes", action }],
  },
});
const rec = { id: "j1", title: "PM", company_name: "Acme", reason: "Skills overlap" };

describe("deriveNextAction", () => {
  it("handles signed-out and no-resume states first", () => {
    expect(deriveNextAction({ signedIn: false, resumeReady: false, ri: null, topRec: null }).kind).toBe("profile");
    expect(deriveNextAction({ signedIn: true, resumeReady: false, ri: ri(50), topRec: rec }).kind).toBe("resume");
  });

  it("surfaces the real RI recommendation when quality is below threshold", () => {
    const a = deriveNextAction({ signedIn: true, resumeReady: true, ri: ri(55), topRec: rec });
    expect(a.kind).toBe("ri");
    expect(a.body).toMatch(/quantified outcome/);
    expect(a.score).toBe(55);
    expect(a.href).toBe("/resume/intelligence");
  });

  it("prefers the top job when RI is healthy", () => {
    const a = deriveNextAction({ signedIn: true, resumeReady: true, ri: ri(88), topRec: rec });
    expect(a.kind).toBe("job");
    expect(a.href).toBe("/job/j1");
    expect(a.body).toBe("Skills overlap");
    expect(a.score).toBe(88);
  });

  it("falls back to RI, then Discover, never inventing content", () => {
    expect(deriveNextAction({ signedIn: true, resumeReady: true, ri: ri(90), topRec: null }).kind).toBe("ri");
    const d = deriveNextAction({ signedIn: true, resumeReady: true, ri: null, topRec: null });
    expect(d.kind).toBe("discover");
    expect(d.score).toBeNull();
  });

  it("does not put a hire chance in job fallback copy", () => {
    const a = deriveNextAction({
      signedIn: true,
      resumeReady: true,
      ri: null,
      topRec: { id: "j2", title: "Dev" },
    });
    expect(a.body).toMatch(/not a chance of being hired/i);
  });

  it("asks to review, not upload, when the resume is an unreviewed draft", () => {
    const a = deriveNextAction({ signedIn: true, resumeReady: false, resumeStatus: "draft", ri: null, topRec: null });
    expect(a.title).toBe("Review your resume");
  });
});
