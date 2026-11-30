import { SwipeDeck } from "@/components/discover/SwipeDeck";
import type { SwipeCardJob } from "@/components/discover/SwipeCard";
import type { Decision } from "@/lib/discover/deck";
import { colors, fontSize, space } from "@hireasian/tokens";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type JobsResponse = {
  data: SwipeCardJob[];
  meta: { count: number };
};

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000";
const DEVICE_ID = "mobile-dev-1";

export default function DiscoverScreen() {
  const insets = useSafeAreaInsets();
  const [jobs, setJobs] = useState<SwipeCardJob[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "empty" | "error">(
    "loading",
  );
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const res = await fetch(`${API_URL}/api/v1/jobs`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as JobsResponse;
      setJobs(body.data);
      setStatus(body.data.length ? "ready" : "empty");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onDecision = useCallback(async (jobId: string, decision: Decision) => {
    try {
      await fetch(`${API_URL}/api/v1/swipes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Device-Id": DEVICE_ID,
        },
        body: JSON.stringify({ job_id: jobId, decision }),
      });
    } catch {
      // Local deck already advanced; retry later.
    }
  }, []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Discover</Text>
        <Text style={styles.sub}>Swipe jobs that fit — every gesture has a button.</Text>
      </View>

      {status === "loading" ? (
        <View style={styles.center} accessibilityRole="progressbar">
          <ActivityIndicator color={colors.jade} />
        </View>
      ) : null}

      {status === "error" ? (
        <View style={styles.center}>
          <Text style={styles.stateTitle}>Couldn’t load jobs</Text>
          <Text style={styles.stateBody}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void load()}
            style={styles.retry}
          >
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {status === "empty" ? (
        <View style={styles.center}>
          <Text style={styles.stateTitle}>You're caught up</Text>
          <Text style={styles.stateBody}>
            Seed jobs via the ingestion CLI, then refresh.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void load()}
            style={styles.retry}
          >
            <Text style={styles.retryText}>Refresh</Text>
          </Pressable>
        </View>
      ) : null}

      {status === "ready" ? <SwipeDeck jobs={jobs} onDecision={onDecision} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: {
    paddingHorizontal: parseInt(space.screenX, 10),
    marginBottom: 4,
  },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: parseInt(fontSize.headline, 10),
    fontWeight: "700",
    color: colors.ink,
  },
  sub: {
    marginTop: 4,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: colors.muted,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, padding: 24 },
  stateTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 20,
    fontWeight: "600",
    color: colors.ink,
  },
  stateBody: { fontSize: 14, color: colors.muted, textAlign: "center", maxWidth: 280 },
  retry: {
    marginTop: 8,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.ink,
    justifyContent: "center",
  },
  retryText: { color: colors.surface, fontWeight: "600" },
});
