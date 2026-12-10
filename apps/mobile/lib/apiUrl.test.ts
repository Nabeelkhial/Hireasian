import { afterEach, describe, expect, it, vi } from "vitest";

describe("resolveApiUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("allows localhost fallback only in __DEV__", async () => {
    vi.stubEnv("EXPO_PUBLIC_API_URL", "");
    const { resolveApiUrl } = await import("./apiUrl");
    expect(resolveApiUrl({ envUrl: "", isDev: true })).toBe("http://127.0.0.1:8000");
  });

  it("fails closed in release when URL is missing", async () => {
    const { resolveApiUrl } = await import("./apiUrl");
    expect(() => resolveApiUrl({ envUrl: "", isDev: false })).toThrow(/EXPO_PUBLIC_API_URL/);
  });

  it("allows explicit localhost in lab e2e release (no HTTPS require)", async () => {
    const { resolveApiUrl } = await import("./apiUrl");
    expect(
      resolveApiUrl({
        envUrl: "http://127.0.0.1:8000",
        isDev: false,
        requireHttpsProduction: false,
      }),
    ).toBe("http://127.0.0.1:8000");
  });

  it("rejects localhost when HTTPS is required", async () => {
    const { resolveApiUrl } = await import("./apiUrl");
    expect(() =>
      resolveApiUrl({
        envUrl: "http://127.0.0.1:8000",
        isDev: false,
        requireHttpsProduction: true,
      }),
    ).toThrow(/localhost/i);
  });

  it("requires HTTPS when beta mode is on", async () => {
    const { resolveApiUrl } = await import("./apiUrl");
    expect(() =>
      resolveApiUrl({
        envUrl: "http://api.example.com",
        isDev: false,
        requireHttpsProduction: true,
      }),
    ).toThrow(/HTTPS/i);
  });

  it("accepts HTTPS production URL", async () => {
    const { resolveApiUrl } = await import("./apiUrl");
    expect(
      resolveApiUrl({
        envUrl: "https://api.openjobclaw.org/",
        isDev: false,
        requireHttpsProduction: true,
      }),
    ).toBe("https://api.openjobclaw.org");
  });
});
