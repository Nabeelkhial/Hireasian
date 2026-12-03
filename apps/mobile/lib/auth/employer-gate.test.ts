import { afterEach, describe, expect, it, vi } from "vitest";
import {
  attemptCandidateLoginOrDetectEmployer,
  credentialsBelongToEmployer,
  employerWebLoginUrl,
  pathLooksLikeEmployerRoute,
} from "./employer-gate";

function fakeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "none" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.x`;
}

describe("employer-gate", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("builds employer web login URL", () => {
    expect(employerWebLoginUrl()).toMatch(/\/employer\/login$/);
  });

  it("detects employer deep-link paths but not the gate route", () => {
    expect(pathLooksLikeEmployerRoute("/employer")).toBe(true);
    expect(pathLooksLikeEmployerRoute("/employer/jobs")).toBe(true);
    expect(pathLooksLikeEmployerRoute("/employer/dashboard")).toBe(true);
    expect(pathLooksLikeEmployerRoute("/employer-web")).toBe(false);
    expect(pathLooksLikeEmployerRoute("/welcome")).toBe(false);
    expect(pathLooksLikeEmployerRoute("/(tabs)/discover")).toBe(false);
  });

  it("credentialsBelongToEmployer is true only on successful employer login", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          access_token: fakeJwt({ typ: "employer", employer_user_id: "e1" }),
        }),
      })),
    );
    expect(await credentialsBelongToEmployer("boss@co.com", "secret")).toBe(true);
  });

  it("credentialsBelongToEmployer is false on 401", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ detail: "Invalid credentials" }),
      })),
    );
    expect(await credentialsBelongToEmployer("x@y.com", "nope")).toBe(false);
  });

  it("attemptCandidateLoginOrDetectEmployer returns employer without storing session", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).includes("/api/v1/auth/login")) {
        return { ok: false, status: 401, json: async () => ({ detail: "Invalid" }) };
      }
      return {
        ok: true,
        json: async () => ({
          access_token: fakeJwt({ typ: "employer", employer_user_id: "e1" }),
        }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);
    const result = await attemptCandidateLoginOrDetectEmployer("boss@co.com", "secret");
    expect(result).toEqual({ kind: "employer" });
  });

  it("attemptCandidateLoginOrDetectEmployer returns candidate on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          access_token: fakeJwt({ typ: "candidate", candidate_id: "c1" }),
          candidate: { id: "c1" },
        }),
      })),
    );
    const result = await attemptCandidateLoginOrDetectEmployer("me@job.com", "secret");
    expect(result.kind).toBe("candidate");
  });
});
