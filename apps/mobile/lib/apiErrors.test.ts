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
