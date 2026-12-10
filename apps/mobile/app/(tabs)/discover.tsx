import { LiveDot } from "@/components/ui/LiveDot";
import { userFacingApiError } from "@/lib/apiErrors";
import { DiscoverSkeleton } from "@/components/discover/DiscoverSkeleton";
import {
  DiscoverFilters,
  EMPTY_FILTERS,
  countActiveFilters,
  filtersToQuery,
  type DiscoverFilterState,
} from "@/components/discover/DiscoverFilters";
import { SwipeDeck } from "@/components/discover/SwipeDeck";
import type { SwipeCardJob } from "@/components/discover/SwipeCard";
import { DataState } from "@/components/ui/DataState";
import { apiDelete, apiGet, apiPost } from "@/lib/api";
import { capture } from "@/lib/analytics";
import { autoApplyToast, type AutoResult, type Decision } from "@/lib/discover/deck";
import { isBrowserOffline, isLikelyOfflineError } from "@/lib/network";
import { useSessionGate } from "@/lib/session/hydration";
import { useThemeColors } from "@/lib/theme/colors";
import { useSessionStore } from "@/stores/session";
import { space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes } from "@/lib/theme/type";

type JobsResponse = {
  data: SwipeCardJob[];
  meta: { count: number; search_backend?: string };
};

export default function DiscoverScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = useThemeColors();
  const gate = useSessionGate();
  const candidate = useSessionStore((s) => s.candidate);
  const resumeReady = Boolean(
    candidate?.resume_ready || candidate?.resume_status === "ready",
  );
  // Logistics prefs are not yet mirrored on the session store — treat as incomplete
  // so Discover does not claim fuller location/work-mode reasons than we have.
  const prefsComplete = false;
  const [jobs, setJobs] = useState<SwipeCardJob[]>([]);
  const [filters, setFilters] = useState<DiscoverFilterState>(EMPTY_FILTERS);
  const [status, setStatus] = useState<"loading" | "ready" | "empty" | "error" | "offline">(
    "loading",
  );
  const [error, setError] = useState<string | null>(null);
  const activeFilters = countActiveFilters(filters);

  const load = useCallback(async () => {
    // Never fire while session is still restoring — show skeleton, not error.
    if (gate.phase === "hydrating") {
      setStatus("loading");
      return;
    }
    setStatus("loading");
    setError(null);
    if (isBrowserOffline()) {
      setStatus("offline");
      return;
    }
    try {
      const qs = filtersToQuery(filters);
      const body = await apiGet<JobsResponse>(`/api/v1/jobs?${qs}`);
      setJobs(body.data);
      setStatus(body.data.length ? "ready" : "empty");
      capture("discover_feed_loaded", {
        count: body.data.length,
        backend: body.meta?.search_backend,
        active_filters: countActiveFilters(filters),
      });
    } catch (e) {
      if (isLikelyOfflineError(e)) {
        setStatus("offline");
        return;
      }
      setError(userFacingApiError(e, "Couldn't load jobs. Try again."));
      setStatus("error");
    }
  }, [filters, gate.phase]);

  useEffect(() => {
    void load();
  }, [load]);

  const onDecision = useCallback(async (jobId: string, decision: Decision) => {
    try {
      const res = await apiPost<{ autonomous_apply?: AutoResult; data?: { autonomous_apply?: AutoResult } }>(
        "/api/v1/swipes",
        { job_id: jobId, decision },
      );
      capture("job_decision", { job_id: jobId, decision, input: "swipe_or_button" });
      return autoApplyToast(res?.data?.autonomous_apply ?? res?.autonomous_apply);
    } catch {
      // Local deck already advanced; retry later.
    }
  }, []);

  const onUndo = useCallback(async (jobId: string) => {
    try {
      await apiDelete(`/api/v1/swipes/${jobId}`);
      capture("job_decision_undone", { job_id: jobId });
    } catch {
      // Local undo already applied.
    }
  }, []);

  const openPrefs = () => {
    router.push("/(tabs)/profile");
  };

  return (
    <View
      testID="discover-screen"
      style={[styles.screen, { paddingTop: insets.top + 8, backgroundColor: theme.paper }]}
    >
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.titleRow}>
              <Text style={[styles.title, { color: theme.ink }]}>Discover</Text>
              <LiveDot />
            </View>
            <Text style={[styles.sub, { color: theme.muted }]}>
              Right to save, left to pass.
            </Text>
          </View>
          <DiscoverFilters
            value={filters}
            onApply={(next) => {
              setFilters(next);
            }}
          />
        </View>
      </View>

      {status === "loading" ? <DiscoverSkeleton /> : null}

      {status === "offline" ? (
        <DataState
          kind="offline"
          title="You’re offline"
          body="Open Saved to review starred roles, or try again when you’re back online."
          actionLabel="Try again"
          onAction={() => void load()}
          secondaryLabel="Edit preferences"
          onSecondary={openPrefs}
        />
      ) : null}

      {status === "error" ? (
        <DataState
          kind="error"
          title="Couldn’t load jobs"
          body={error || "Something went wrong loading Discover."}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : null}

      {status === "empty" ? (
        <DataState
          kind="empty"
          title={activeFilters ? "No jobs match these filters" : "You’re caught up"}
          body={
            activeFilters
              ? "Clear filters or broaden workplace, seniority, or skills, then apply again."
              : "No open jobs in your feed right now. Refresh, widen preferences, or check back after the next ingestion run."
          }
          actionLabel={activeFilters ? "Clear filters" : "Refresh"}
          onAction={() =>
            activeFilters ? setFilters(EMPTY_FILTERS) : void load()
          }
          secondaryLabel={activeFilters ? "Refresh" : "Edit preferences"}
          onSecondary={() => (activeFilters ? void load() : openPrefs())}
        />
      ) : null}

      {status === "ready" ? (
        <SwipeDeck
          jobs={jobs}
          onDecision={onDecision}
          onUndo={onUndo}
          onSeeSimilar={(id) => router.push({ pathname: "/job/[id]", params: { id } })}
          resumeReady={resumeReady}
          prefsComplete={prefsComplete}
          emptyTitle="You’re caught up"
          emptyBody="New matches arrive each morning. Start over to review this deck, or edit preferences to widen your feed."
          emptyPrimaryLabel="Start over"
          emptySecondaryLabel="Edit preferences"
          onEmptySecondary={openPrefs}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    paddingHorizontal: parseInt(space.screenX, 10),
    marginBottom: 4,
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: fontSizes.headline,
    fontWeight: "700",
  },
  sub: {
    marginTop: 4,
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.body,
  },
  prefsLink: { marginTop: 8, minHeight: 44, justifyContent: "center" },
  prefsLinkText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.body,
    fontWeight: "600",
  },
});
