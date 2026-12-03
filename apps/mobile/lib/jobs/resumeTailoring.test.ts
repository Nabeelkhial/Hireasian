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
  apiPut: vi.fn(),
}));

import { ApiError } from "@/lib/api";
import { exportPath, previewPath, userFacingTailorError } from "./resumeTailoring";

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
