/**
 * Pure session gate helpers (no React / Expo imports — safe for Vitest).
 */

export type SessionGate =
  | { phase: "hydrating"; accessToken: null }
  | { phase: "signed_out"; accessToken: null }
  | { phase: "ready"; accessToken: string };

export function getSessionGate(
  hydrated: boolean,
  accessToken: string | null,
): SessionGate {
  if (!hydrated) {
    return { phase: "hydrating", accessToken: null };
  }
  if (!accessToken) {
    return { phase: "signed_out", accessToken: null };
  }
  return { phase: "ready", accessToken };
}

/** True when authenticated fetches are allowed. */
export function canFetchAuthenticated(gate: SessionGate): boolean {
  return gate.phase === "ready";
}
