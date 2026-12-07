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
  apiPut: vi.fn(),
}));

import { ApiError, apiDelete, apiPost } from "@/lib/api";
import {
  exportPath,
  muteTailorSuggestion,
  previewPath,
  unmuteTailorSuggestion,
  userFacingTailorError,
} from "./resumeTailoring";

describe("resumeTailoring helpers", () => {
  it("builds export and preview paths", () => {
    expect(exportPath("job1", "ver1", "pdf")).toContain("/jobs/job1/resume-versions/ver1/export");
    expect(exportPath("job1", "ver1", "pdf")).toContain("format=pdf");
    expect(previewPath("job1", "ver1")).toContain("/preview");
  });

  it("maps auth and integrity errors for candidates", () => {
    expect(userFacingTailorError(new ApiError(401, "x"))).toMatch(/sign in/i);
    expect(userFacingTailorError(new ApiError(422, "Unsupported metric or number '99'"))).toMatch(
      /99|rejected|grounded/i,
    );
    expect(userFacingTailorError(new ApiError(410, "closed"))).toMatch(/no longer open/i);
  });
});

describe("tailor suggestion mute", () => {
  it("POSTs to the mute path and unwraps data", async () => {
    vi.mocked(apiPost).mockResolvedValueOnce({ data: { version_id: "v1", status: "draft" } });
    const v = await muteTailorSuggestion("job 1", "v1", "s/1");
    expect(apiPost).toHaveBeenCalledWith(
      "/api/v1/jobs/job 1/resume-versions/v1/suggestions/s%2F1/mute",
      {},
    );
    expect(v.version_id).toBe("v1");
  });

  it("DELETEs the mute path on unmute", async () => {
    vi.mocked(apiDelete).mockResolvedValueOnce({
      data: { version_id: "v1", status: "draft", counts: { pending: 2, muted: 0 } },
    });
    const v = await unmuteTailorSuggestion("job1", "v1", "s1");
    expect(apiDelete).toHaveBeenCalledWith(
      "/api/v1/jobs/job1/resume-versions/v1/suggestions/s1/mute",
    );
    expect(v.counts?.pending).toBe(2);
  });
});
