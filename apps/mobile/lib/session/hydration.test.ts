import { describe, expect, it } from "vitest";
import {
  canFetchAuthenticated,
  getSessionGate,
} from "@/lib/session/hydrationGate";

describe("session hydration gate", () => {
  it("stays hydrating until hydrated flag flips — no unauthenticated fetch", () => {
    const gate = getSessionGate(false, null);
    expect(gate.phase).toBe("hydrating");
    expect(canFetchAuthenticated(gate)).toBe(false);
  });

  it("does not fetch while hydrating even if a stale token string is present", () => {
    const gate = getSessionGate(false, "stale.jwt.token");
    expect(gate.phase).toBe("hydrating");
    expect(canFetchAuthenticated(gate)).toBe(false);
  });

  it("signed_out after hydrate with no token", () => {
    const gate = getSessionGate(true, null);
    expect(gate.phase).toBe("signed_out");
    expect(canFetchAuthenticated(gate)).toBe(false);
  });

  it("ready after hydrate with token — Discover/Applications/Saved may fetch", () => {
    const gate = getSessionGate(true, "access.jwt");
    expect(gate).toEqual({ phase: "ready", accessToken: "access.jwt" });
    expect(canFetchAuthenticated(gate)).toBe(true);
  });
});
