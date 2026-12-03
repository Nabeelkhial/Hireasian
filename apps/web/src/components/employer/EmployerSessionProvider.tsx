"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  getEmployerMe,
  EmployerApiError,
} from "@/lib/employer-api";
import {
  type EmployerOrganization,
  type EmployerUser,
  getEmployerOrgId,
  getEmployerToken,
  logoutEmployer,
  setEmployerOrgId,
} from "@/lib/employer-auth";

type SessionState = {
  user: EmployerUser | null;
  organizations: EmployerOrganization[];
  orgId: string | null;
  org: EmployerOrganization | null;
  loading: boolean;
  error: string | null;
  setOrgId: (id: string) => void;
  refresh: () => Promise<void>;
  signOut: () => void;
};

const EmployerSessionContext = createContext<SessionState | null>(null);

export function EmployerSessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<EmployerUser | null>(null);
  const [organizations, setOrganizations] = useState<EmployerOrganization[]>([]);
  const [orgId, setOrgIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const token = getEmployerToken();
    if (!token) {
      setUser(null);
      setOrganizations([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const me = await getEmployerMe();
      setUser(me.employer_user);
      setOrganizations(me.organizations);
      let active = getEmployerOrgId();
      if (!active || !me.organizations.some((o) => o.id === active)) {
        active = me.organizations[0]?.id ?? null;
        if (active) setEmployerOrgId(active);
      }
      setOrgIdState(active);
    } catch (e) {
      const msg =
        e instanceof EmployerApiError ? e.detail : "Could not load your account";
      setError(msg);
      if (e instanceof EmployerApiError && e.status === 401) {
        logoutEmployer();
        return;
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setOrgId = useCallback((id: string) => {
    setEmployerOrgId(id);
    setOrgIdState(id);
  }, []);

  const org = useMemo(
    () => organizations.find((o) => o.id === orgId) ?? null,
    [organizations, orgId],
  );

  const signOut = useCallback(() => {
    logoutEmployer();
    router.push("/employer/login");
  }, [router]);

  const value = useMemo(
    () => ({
      user,
      organizations,
      orgId,
      org,
      loading,
      error,
      setOrgId,
      refresh,
      signOut,
    }),
    [user, organizations, orgId, org, loading, error, setOrgId, refresh, signOut],
  );

  return (
    <EmployerSessionContext.Provider value={value}>{children}</EmployerSessionContext.Provider>
  );
}

export function useEmployerSession(): SessionState {
  const ctx = useContext(EmployerSessionContext);
  if (!ctx) {
    throw new Error("useEmployerSession must be used within EmployerSessionProvider");
  }
  return ctx;
}