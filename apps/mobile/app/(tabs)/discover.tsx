import { colors, fontSize, radius, space } from "@hireasian/tokens";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type JobCard = {
  id: string;
  title: string;
  company_name: string;
  location: string | null;
  apply_url: string;
  source: string;
  fit_score: number | null;
};

type JobsResponse = {
  data: JobCard[];
  meta: { count: number };
};

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000";

export default function DiscoverScreen() {
  const insets = useSafeAreaInsets();
  const [jobs, setJobs] = useState<JobCard[]>([]);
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

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <Text style={styles.title}>Discover</Text>
      <Text style={styles.sub}>Matches from your HireAsian feed</Text>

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
          <Text style={styles.stateTitle}>You’re caught up</Text>
          <Text style={styles.stateBody}>
            Seed jobs via the ingestion CLI, then pull to refresh.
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

      {status === "ready" ? (
        <FlatList
          data={jobs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24, gap: 12 }}
          refreshControl={
            <RefreshControl refreshing={false} onRefresh={() => void load()} />
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardMeta}>
                {item.company_name}
                {item.location ? ` · ${item.location}` : ""}
              </Text>
              <Text style={styles.cardSource}>{item.source}</Text>
            </View>
          )}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
    paddingHorizontal: parseInt(space.screenX, 10),
  },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: parseInt(fontSize.headline, 10),
    fontWeight: "700",
    color: colors.ink,
  },
  sub: {
    marginTop: 4,
    marginBottom: 16,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: colors.muted,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  stateTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 20,
    fontWeight: "600",
    color: colors.ink,
  },
  stateBody: {
    fontSize: 14,
    color: colors.muted,
    textAlign: "center",
    maxWidth: 280,
  },
  retry: {
    marginTop: 8,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: parseInt(radius.button, 10),
    backgroundColor: colors.ink,
    justifyContent: "center",
  },
  retryText: { color: colors.surface, fontWeight: "600" },
  card: {
    backgroundColor: colors.surface,
    borderRadius: parseInt(radius.swipeCard, 10),
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 4,
  },
  cardTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 18,
    fontWeight: "600",
    color: colors.ink,
  },
  cardMeta: { fontSize: 13, color: colors.muted },
  cardSource: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.jade,
  },
});
