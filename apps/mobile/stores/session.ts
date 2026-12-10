import { API_URL } from "@/lib/api";
import { isEmployerAccessToken } from "@/lib/auth/jwt-payload";
import {
  secureDeleteItem,
  secureGetItem,
  secureSetItem,
} from "@/lib/secure-storage";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

const META_KEY = "hireasian.session.meta.v1";
const ACCESS_KEY = "hireasian.access.v1";
const REFRESH_KEY = "hireasian.refresh.v1";
const LEGACY_KEY = "hireasian.session.v1";

export type SessionCandidate = {
  id: string;
  email: string;
  first: string;
  last: string;
  plan: string;
  can_prepare: boolean;
  applications_daily_cap: number;
  applications_count_day: number;
  resume_status?: string;
  resume_ready?: boolean;
  email_verified?: boolean;
  discoverable_to_employers?: boolean;
  share_resume_on_apply?: boolean;
  /** Server runs a free launch: every feature is free, so the app never sells a plan. */
  free_launch?: boolean;
};

type SessionState = {
  accessToken: string | null;
  refreshToken: string | null;
  candidate: SessionCandidate | null;
  hydrated: boolean;
  /** Set when an employer JWT was rejected on hydrate — route to /employer-web. */
  pendingEmployerGate: boolean;
  clearEmployerGate: () => void;
  setSession: (
    accessToken: string,
    candidate: SessionCandidate,
    refreshToken?: string,
  ) => Promise<void>;
  clearSession: () => Promise<void>;
  hydrate: () => Promise<void>;
  refreshMe: () => Promise<void>;
};

export function mapSessionCandidate(body: Record<string, unknown>): SessionCandidate {
  return {
    id: String(body.id),
    email: String(body.email),
    first: String(body.first ?? ""),
    last: String(body.last ?? ""),
    plan: String(body.plan ?? ""),
    can_prepare: Boolean(body.can_prepare),
    applications_daily_cap: Number(body.applications_daily_cap ?? 0),
    applications_count_day: Number(body.applications_count_day ?? 0),
    resume_status: String(body.resume_status ?? "missing"),
    resume_ready: Boolean(body.resume_ready),
    email_verified: Boolean(body.email_verified),
    discoverable_to_employers: Boolean(body.discoverable_to_employers),
    share_resume_on_apply:
      body.share_resume_on_apply === undefined ? true : Boolean(body.share_resume_on_apply),
    free_launch: Boolean(body.free_launch),
  };
}

async function persistMeta(candidate: SessionCandidate | null) {
  if (!candidate) {
    await AsyncStorage.removeItem(META_KEY);
    return;
  }
  await AsyncStorage.setItem(META_KEY, JSON.stringify({ candidate }));
}

async function migrateLegacyStorage(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(LEGACY_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      accessToken?: string;
      refreshToken?: string;
      candidate?: SessionCandidate;
    };
    if (parsed.accessToken) {
      await secureSetItem(ACCESS_KEY, parsed.accessToken);
    }
    if (parsed.refreshToken) {
      await secureSetItem(REFRESH_KEY, parsed.refreshToken);
    }
    if (parsed.candidate) {
      await persistMeta(parsed.candidate);
    }
    await AsyncStorage.removeItem(LEGACY_KEY);
  } catch {
    await AsyncStorage.removeItem(LEGACY_KEY).catch(() => undefined);
  }
}

export function getAccessToken(): string | null {
  return useSessionStore.getState().accessToken;
}

export function getRefreshToken(): string | null {
  return useSessionStore.getState().refreshToken;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  accessToken: null,
  refreshToken: null,
  candidate: null,
  hydrated: false,
  pendingEmployerGate: false,
  clearEmployerGate: () => set({ pendingEmployerGate: false }),
  setSession: async (accessToken, candidate, refreshToken) => {
    // Mobile is candidate-only — never persist employer JWTs.
    if (isEmployerAccessToken(accessToken)) {
      await get().clearSession();
      set({ pendingEmployerGate: true });
      throw new Error("EMPLOYER_TOKEN_ON_MOBILE");
    }
    const nextRefresh = refreshToken ?? get().refreshToken;
    set({ accessToken, candidate, refreshToken: nextRefresh });
    await persistMeta(candidate);
    await secureSetItem(ACCESS_KEY, accessToken);
    if (nextRefresh) {
      await secureSetItem(REFRESH_KEY, nextRefresh);
    } else {
      await secureDeleteItem(REFRESH_KEY);
    }
  },
  clearSession: async () => {
    const refresh = get().refreshToken;
    set({ accessToken: null, refreshToken: null, candidate: null });
    await persistMeta(null);
    await secureDeleteItem(ACCESS_KEY);
    await secureDeleteItem(REFRESH_KEY);
    if (refresh) {
      try {
        await fetch(`${API_URL}/api/v1/auth/logout`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ refresh_token: refresh }),
        });
      } catch {
        // best-effort revocation
      }
    }
  },
  hydrate: async () => {
    try {
      await migrateLegacyStorage();
      const [access, refresh, metaRaw] = await Promise.all([
        secureGetItem(ACCESS_KEY),
        secureGetItem(REFRESH_KEY),
        AsyncStorage.getItem(META_KEY),
      ]);
      let candidate: SessionCandidate | null = null;
      if (metaRaw) {
        const parsed = JSON.parse(metaRaw) as { candidate?: SessionCandidate };
        if (parsed.candidate?.id) {
          candidate = parsed.candidate;
        }
      }
      if (access && isEmployerAccessToken(access)) {
        await secureDeleteItem(ACCESS_KEY);
        await secureDeleteItem(REFRESH_KEY);
        await persistMeta(null);
        set({
          accessToken: null,
          refreshToken: null,
          candidate: null,
          hydrated: true,
          pendingEmployerGate: true,
        });
        return;
      }
      if (access && candidate) {
        set({ accessToken: access, refreshToken: refresh, candidate });
        try {
          const res = await fetch(`${API_URL}/api/v1/auth/me`, {
            headers: {
              Authorization: `Bearer ${access}`,
              Accept: "application/json",
            },
          });
          if (res.ok) {
            const body = (await res.json()) as Record<string, unknown>;
            const fresh = mapSessionCandidate(body);
            set({ accessToken: access, refreshToken: refresh, candidate: fresh });
            await persistMeta(fresh);
          } else if (res.status === 401) {
            if (refresh) {
              const { refreshAccessToken } = await import("@/lib/auth-refresh");
              const ok = await refreshAccessToken();
              if (!ok) {
                await get().clearSession();
              }
            } else {
              await get().clearSession();
            }
          }
        } catch {
          // keep cached session offline
        }
        set({ hydrated: true });
        return;
      }
    } catch {
      // ignore corrupt storage
    }
    set({ hydrated: true });
  },
  refreshMe: async () => {
    const token = get().accessToken;
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      if (!res.ok) return;
      const body = (await res.json()) as Record<string, unknown>;
      const candidate = mapSessionCandidate(body);
      set({ candidate });
      await persistMeta(candidate);
    } catch {
      // ignore
    }
  },
}));