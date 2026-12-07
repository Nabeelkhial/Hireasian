import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  apiGetText: vi.fn(),
}));

import { ApiError, apiGetText } from "@/lib/api";
import { fetchResumePreviewHtml, resumePreviewPath, userFacingPreviewError } from "./preview";

describe("resume preview helpers", () => {
  it("uses the authenticated preview endpoint", async () => {
    vi.mocked(apiGetText).mockResolvedValueOnce("<html></html>");
    expect(resumePreviewPath()).toBe("/api/v1/resumes/me/preview");
    await expect(fetchResumePreviewHtml()).resolves.toBe("<html></html>");
    expect(apiGetText).toHaveBeenCalledWith("/api/v1/resumes/me/preview");
  });

  it("maps errors to friendly copy without raw HTTP", () => {
    const msgs = [
      userFacingPreviewError(new ApiError(401, "HTTP 401")),
      userFacingPreviewError(new ApiError(404, "HTTP 404")),
      userFacingPreviewError(new ApiError(500, "HTTP 500")),
      userFacingPreviewError(new TypeError("Failed to fetch")),
      userFacingPreviewError(new Error("HTTP 418 teapot")),
    ];
    expect(msgs[0]).toMatch(/sign in/i);
    expect(msgs[1]).toMatch(/no resume/i);
    expect(msgs[2]).toMatch(/couldn’t build/i);
    expect(msgs[3]).toMatch(/network/i);
    for (const m of msgs) expect(m).not.toMatch(/HTTP \d/);
  });
});
