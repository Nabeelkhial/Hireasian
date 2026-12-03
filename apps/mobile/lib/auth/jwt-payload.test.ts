import { describe, expect, it } from "vitest";
import {
  decodeJwtPayload,
  isCandidateAccessToken,
  isEmployerAccessToken,
} from "./jwt-payload";

function fakeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString(
    "base64url",
  );
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

describe("jwt-payload", () => {
  it("decodes employer and candidate typ claims", () => {
    const employer = fakeJwt({ typ: "employer", employer_user_id: "e1" });
    const candidate = fakeJwt({ typ: "candidate", candidate_id: "c1" });
    expect(decodeJwtPayload(employer)?.typ).toBe("employer");
    expect(isEmployerAccessToken(employer)).toBe(true);
    expect(isCandidateAccessToken(employer)).toBe(false);
    expect(isCandidateAccessToken(candidate)).toBe(true);
    expect(isEmployerAccessToken(candidate)).toBe(false);
  });

  it("returns false for empty or malformed tokens", () => {
    expect(isEmployerAccessToken(null)).toBe(false);
    expect(isEmployerAccessToken("not-a-jwt")).toBe(false);
    expect(decodeJwtPayload("a.b")).toBeNull();
  });
});
