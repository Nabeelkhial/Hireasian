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
  apiPatch: vi.fn(),
}));

import { ApiError } from "@/lib/api";
import { kindLabel, readinessLabel, userFacingCpiError } from "./potential";

describe("CPI helpers", () => {
  it("labels readiness and pathway kinds", () => {
    expect(readinessLabel("strong_evidence_overlap")).toMatch(/strong/i);
    expect(kindLabel("cross_domain")).toMatch(/cross/i);
  });

  it("maps auth errors", () => {
    expect(userFacingCpiError(new ApiError(401, "x"))).toMatch(/sign in/i);
  });
});
