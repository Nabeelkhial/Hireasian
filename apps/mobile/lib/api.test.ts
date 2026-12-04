import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-refresh", () => ({ refreshAccessToken: vi.fn(async () => false) }));
vi.mock("@/stores/session", () => ({
  getAccessToken: () => "tok",
  useSessionStore: { getState: () => ({ clearSession: vi.fn() }) },
}));

import { ApiError, apiGetText } from "./api";

afterEach(() => vi.unstubAllGlobals());

describe("apiGetText", () => {
  it("sends Accept text/html, auth, and no JSON Content-Type", async () => {
    const fetchMock = vi.fn(async () => new Response("<p>hi</p>", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(apiGetText("/x")).resolves.toBe("<p>hi</p>");
    const init = (fetchMock.mock.calls[0] as unknown as [string, { headers: Record<string, string>; method: string }])[1];
    expect(init.method).toBe("GET");
    expect(init.headers.Accept).toBe("text/html");
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(init.headers["Content-Type"]).toBeUndefined();
  });

  it("throws ApiError on failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ detail: "nope" }), { status: 404 })),
    );
    await expect(apiGetText("/x")).rejects.toBeInstanceOf(ApiError);
  });
});
