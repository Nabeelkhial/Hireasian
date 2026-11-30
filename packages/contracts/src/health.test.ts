import { describe, it, expect } from "vitest";
import { isHealthResponse, type HealthResponse } from "./health";

describe("HealthResponse", () => {
  it("accepts the canonical ok payload", () => {
    const fixture: HealthResponse = {
      status: "ok",
      service: "api",
      version: "0.1.0",
    };
    expect(isHealthResponse(fixture)).toBe(true);
    expect(fixture.status).toBe("ok");
  });

  it("rejects malformed payloads", () => {
    expect(isHealthResponse({ status: "ok" })).toBe(false);
    expect(isHealthResponse(null)).toBe(false);
  });
});
