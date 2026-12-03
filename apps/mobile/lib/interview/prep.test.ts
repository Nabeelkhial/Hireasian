import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => {
  class ApiError extends Error {
    status: number;
    code?: string;
    constructor(status: number, message: string, opts?: { code?: string }) {
      super(message);
      this.status = status;
      this.code = opts?.code;
    }
  }
  return {
    ApiError,
    apiGet: vi.fn(),
    apiPost: vi.fn(),
  };
});

describe("interview prep helpers", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("barWidth clamps 0..100%", async () => {
    const { barWidth } = await import("./prep");
    expect(barWidth(0.4)).toBe("40%");
    expect(barWidth(-1)).toBe("0%");
    expect(barWidth(2)).toBe("100%");
  });

  it("maps 402 to subscribe copy", async () => {
    const { ApiError } = await import("@/lib/api");
    const { userFacingInterviewError } = await import("./prep");
    expect(
      userFacingInterviewError(new ApiError(402, "need plan", { code: "pay" })),
    ).toMatch(/Subscribe/i);
  });
});
