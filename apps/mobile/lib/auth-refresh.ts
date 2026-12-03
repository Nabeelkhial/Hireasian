import { API_URL } from "@/lib/api";
import {
  getRefreshToken,
  mapSessionCandidate,
  useSessionStore,
} from "@/stores/session";

type RefreshResponse = {
  access_token: string;
  refresh_token: string;
  candidate: Record<string, unknown>;
};

let inflightRefresh: Promise<boolean> | null = null;

/**
 * Single-flight refresh: concurrent callers share one in-flight request.
 * On success, rotates access + refresh tokens in secure storage via the session store.
 * On failure (401 / 403 / reuse), clears the session. Never logs token values.
 */
export async function refreshAccessToken(): Promise<boolean> {
  if (inflightRefresh) {
    return inflightRefresh;
  }
  inflightRefresh = doRefresh().finally(() => {
    inflightRefresh = null;
  });
  return inflightRefresh;
}

/** @internal — reset single-flight gate for unit tests */
export function __resetRefreshFlightForTests(): void {
  inflightRefresh = null;
}

async function doRefresh(): Promise<boolean> {
  const refresh = getRefreshToken();
  if (!refresh) {
    await useSessionStore.getState().clearSession();
    return false;
  }
  try {
    const res = await fetch(`${API_URL}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) {
      await useSessionStore.getState().clearSession();
      return false;
    }
    const body = (await res.json()) as RefreshResponse;
    const candidate = mapSessionCandidate(body.candidate);
    await useSessionStore
      .getState()
      .setSession(body.access_token, candidate, body.refresh_token);
    return true;
  } catch {
    await useSessionStore.getState().clearSession();
    return false;
  }
}