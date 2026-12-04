import { describe, expect, it } from "vitest";
import { assertPasswordAllowedForRelease } from "./devPasswordGuard";

describe("assertPasswordAllowedForRelease", () => {
  it("allows any password in dev builds", () => {
    expect(() =>
      assertPasswordAllowedForRelease("hireasian-dev-pass", { isDev: true }),
    ).not.toThrow();
  });

  it("throws for known bypass in release builds", () => {
    expect(() =>
      assertPasswordAllowedForRelease("hireasian-dev-pass", { isDev: false }),
    ).toThrow(/release builds/i);
  });

  it("allows normal passwords in release builds", () => {
    expect(() =>
      assertPasswordAllowedForRelease("my-secure-password", { isDev: false }),
    ).not.toThrow();
  });
});