import { describe, expect, it } from "vitest";
import { RATE_LIMIT_USER_MESSAGE, isRateLimited, userFacingApiError } from "./apiErrors";

describe("userFacingApiError", () => {
  it("maps 429 to calm copy", () => {
    const err = { status: 429, message: "Too many attempts — wait (10 per 3600s)." };
    expect(userFacingApiError(err)).toBe(RATE_LIMIT_USER_MESSAGE);
    expect(isRateLimited(err)).toBe(true);
  });

  it("passes through non-429 detail", () => {
    expect(userFacingApiError({ status: 401, message: "Invalid email or password" })).toBe(
      "Invalid email or password",
    );
  });

  it("hides 5xx and network text behind the screen's copy", () => {
    expect(userFacingApiError({ status: 500, message: "Internal error" }, "Couldn't load jobs. Try again.")).toBe(
      "Couldn't load jobs. Try again.",
    );
    expect(userFacingApiError(new TypeError("Failed to fetch"), "x")).toMatch(/offline/);
    expect(userFacingApiError(new Error("boom"), "Couldn't save.")).toBe("Couldn't save.");
  });
});

describe("server error reference", () => {
  it("adds a short ref from the request id on 5xx only", () => {
    const id = "3f2a9c1e-7b44-4d2a-9e10-aa55bb66cc77";
    expect(userFacingApiError({ status: 500, message: "Internal error", requestId: id }, "Couldn't load jobs. Try again."))
      .toBe("Couldn't load jobs. Try again. (ref 3f2a9c1e)");
    expect(userFacingApiError({ status: 500, message: "Internal error" }, "Try again.")).toBe("Try again.");
    expect(userFacingApiError({ status: 404, message: "Job not found", requestId: id })).toBe("Job not found");
  });
});
