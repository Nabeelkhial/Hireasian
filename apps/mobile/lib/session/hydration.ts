import { useSessionStore } from "@/stores/session";
import {
  canFetchAuthenticated,
  getSessionGate,
  type SessionGate,
} from "@/lib/session/hydrationGate";
import { useMemo } from "react";

export type { SessionGate };
export { canFetchAuthenticated, getSessionGate };

/**
 * Hook for screens that must wait for hydrate before API calls.
 * Root layout already blocks render until `hydrated`, but screens must still
 * treat `hydrating` as loading (not error) for remounts / HMR.
 *
 * Memoized so `gate` keeps referential identity across renders — screens that
 * put `gate` in `useCallback`/`useEffect` deps must not refetch every paint.
 */
export function useSessionGate(): SessionGate {
  const hydrated = useSessionStore((s) => s.hydrated);
  const accessToken = useSessionStore((s) => s.accessToken);
  return useMemo(
    () => getSessionGate(hydrated, accessToken),
    [hydrated, accessToken],
  );
}
