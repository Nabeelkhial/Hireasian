import { isEmployerAccessToken } from "@/lib/auth/jwt-payload";
import { resolveApiUrl } from "@/lib/apiUrl";

/** Resolve without importing `@/lib/api` (avoids secure-store in unit tests). */
const API_URL = (() => {
  try {
    return resolveApiUrl();
  } catch {
    return process.env.EXPO_PUBLIC_API_URL?.trim() || "http://127.0.0.1:8000";
  }
})();

/** Web employer entry — mobile never stores an employer session. */
export function employerWebLoginUrl(): string {
  const base = (process.env.EXPO_PUBLIC_WEB_URL || "http://localhost:3000").replace(
    /\/$/,
    "",
  );
  return `${base}/employer/login`;
}

export function pathLooksLikeEmployerRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const p = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  // Intentional candidate-app gate — not an employer product screen.
  if (p === "/employer-web") return false;
  return (
    p === "/employer" ||
    p.startsWith("/employer/") ||
    // Deep-link style segments such as /foo/employer/bar
    /(^|\/)employer(\/|$)/.test(p)
  );
}

/**
 * Probe whether email/password authenticates as an employer.
 * Never persists the returned token — mobile must not hold employer sessions.
 */
export async function credentialsBelongToEmployer(
  email: string,
  password: string,
): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/v1/employer/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
      }),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { access_token?: string };
    // Confirm typ when present; treat successful employer login as employer regardless
    if (body.access_token && isEmployerAccessToken(body.access_token)) {
      return true;
    }
    return Boolean(body.access_token);
  } catch {
    return false;
  }
}

export type CandidateAuthAttempt =
  | { kind: "candidate"; accessToken: string; body: Record<string, unknown> }
  | { kind: "employer" }
  | { kind: "rate_limited" }
  | { kind: "invalid" };

/**
 * Attempt candidate login; if it fails, probe employer login without converting roles.
 */
export async function attemptCandidateLoginOrDetectEmployer(
  email: string,
  password: string,
): Promise<CandidateAuthAttempt> {
  try {
    const res = await fetch(`${API_URL}/api/v1/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
      }),
    });
    if (res.ok) {
      const body = (await res.json()) as Record<string, unknown>;
      const accessToken = String(body.access_token || "");
      if (isEmployerAccessToken(accessToken)) {
        // Defensive: candidate endpoint must never return employer tokens
        return { kind: "employer" };
      }
      if (!accessToken) return { kind: "invalid" };
      return { kind: "candidate", accessToken, body };
    }
    if (res.status === 429) {
      return { kind: "rate_limited" };
    }
  } catch {
    // fall through to employer probe
  }

  if (await credentialsBelongToEmployer(email, password)) {
    return { kind: "employer" };
  }
  return { kind: "invalid" };
}
