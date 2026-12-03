import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __resetRefreshFlightForTests, refreshAccessToken } from "./auth-refresh";

const setSession = vi.fn(async () => undefined);
const clearSession = vi.fn(async () => undefined);
const getRefreshToken = vi.fn(() => "refresh-token-alpha" as string | null);

vi.mock("@/stores/session", () => ({
  getRefreshToken: () => getRefreshToken(),
  mapSessionCandidate: (body: Record<string, unknown>) => ({
    id: String(body.id ?? "cand-1"),
    email: String(body.email ?? "user@example.com"),
    first: String(body.first ?? ""),
    last: String(body.last ?? ""),
    plan: String(body.plan ?? "free"),
    can_prepare: Boolean(body.can_prepare),
    applications_daily_cap: 0,
    applications_count_day: 0,
  }),
  useSessionStore: {
    getState: () => ({
      setSession,
      clearSession,
    }),
  },
}));

describe("refreshAccessToken", () => {
  beforeEach(() => {
    __resetRefreshFlightForTests();
    setSession.mockClear();
    clearSession.mockClear();
    getRefreshToken.mockReturnValue("refresh-token-alpha");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    __resetRefreshFlightForTests();
  });

  it("shares a single in-flight refresh across concurrent callers", async () => {
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(
            () =>
              resolve(
                new Response(
                  JSON.stringify({
                    access_token: "next-access",
                    refresh_token: "next-refresh",
                    candidate: { id: "cand-1", email: "user@example.com", plan: "free" },
                  }),
                  { status: 200, headers: { "Content-Type": "application/json" } },
                ),
              ),
            20,
          );
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const [a, b] = await Promise.all([refreshAccessToken(), refreshAccessToken()]);

    expect(a).toBe(true);
    expect(b).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(setSession).toHaveBeenCalledTimes(1);
    expect(clearSession).not.toHaveBeenCalled();
  });

  it("clears session when refresh returns 401", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("{}", { status: 401 }))),
    );

    const ok = await refreshAccessToken();
    expect(ok).toBe(false);
    expect(clearSession).toHaveBeenCalledTimes(1);
    expect(setSession).not.toHaveBeenCalled();
  });

  it("clears session when no refresh token is stored", async () => {
    getRefreshToken.mockReturnValue(null);
    vi.stubGlobal("fetch", vi.fn());

    const ok = await refreshAccessToken();
    expect(ok).toBe(false);
    expect(clearSession).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
  });
});