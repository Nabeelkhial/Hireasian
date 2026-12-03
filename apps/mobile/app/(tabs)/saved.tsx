import { JobListRow } from "@/components/list/JobListRow";
import { EnterUp } from "@/components/job/EnterUp";
import { apiGet } from "@/lib/api";
import { colors, fontSize, radius, space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type SavedJob = {
  id: string;
  title: string;
  company_name: string;
  location: string | null;
  fit_score: number | null;
  decision: "interested" | "priority";
};

type SavedResponse = { data: SavedJob[]; meta: { count: number } };

type Filter = "all" | "priority";

export default function SavedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [items, setItems] = useState<SavedJob[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "empty" | "error">(
    "loading",
  );
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  const load = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const body = await apiGet<SavedResponse>("/api/v1/saved");
      setItems(body.data);
      setStatus(body.data.length ? "ready" : "empty");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const priority = useMemo(
    () => items.filter((j) => j.decision === "priority"),
    [items],
  );
  const interested = useMemo(
    () => items.filter((j) => j.decision === "interested"),
    [items],
  );

  const showPriority = filter === "all" || filter === "priority";
  const showInterested = filter === "all";
  const priorityOnly =
    filter === "priority"
      ? priority
      : filter === "all"
        ? interested
        : [];

  const fitLine = (j: SavedJob) => {
    const parts = [j.company_name];
    if (j.fit_score != null) parts.push(`${j.fit_score} fit`);
    if (j.location) parts.push(j.location);
    return parts.join(" · ");
  };

  const renderSection = (title: string, jobs: SavedJob[]) => {
    if (jobs.length === 0) return null;
    return (
      <EnterUp style={styles.section}>
        <Text style={styles.sectionLabel}>{title}</Text>
        <View style={styles.card}>
          {jobs.map((job, idx) => (
            <JobListRow
              key={job.id}
              title={job.title}
              companyName={job.company_name}
              subtitle={fitLine(job)}
              isLast={idx === jobs.length - 1}
              onPress={() =>
                router.push({ pathname: "/job/[id]", params: { id: job.id } })
              }
            />
          ))}
        </View>
      </EnterUp>
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Saved
        </Text>
      </View>

      {status === "loading" ? (
        <View style={styles.center} accessibilityRole="progressbar">
          <ActivityIndicator color={colors.jade} />
        </View>
      ) : null}

      {status === "error" ? (
        <View style={styles.center}>
          <Text style={styles.stateTitle}>Couldn’t load saved jobs</Text>
          <Text style={styles.stateBody}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {status === "empty" ? (
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIcon}>
            <Text style={styles.emptyIconMark}>☆</Text>
          </View>
          <Text style={styles.emptyTitle}>Nothing saved yet</Text>
          <Text style={styles.emptyBody}>
            Swipe up on a job to save it as a priority, or tap the bookmark on any job.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/(tabs)/discover")}
            style={styles.cta}
          >
            <Text style={styles.ctaText}>Go to Discover</Text>
          </Pressable>
        </View>
      ) : null}

      {status === "ready" ? (
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + 24 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <EnterUp>
            <View style={styles.filters}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: filter === "all" }}
                onPress={() => setFilter("all")}
                style={[styles.filterChip, filter === "all" && styles.filterChipOn]}
              >
                <Text
                  style={[styles.filterText, filter === "all" && styles.filterTextOn]}
                >
                  All {items.length}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: filter === "priority" }}
                onPress={() => setFilter("priority")}
                style={[styles.filterChip, filter === "priority" && styles.filterChipOn]}
              >
                <Text
                  style={[
                    styles.filterText,
                    filter === "priority" && styles.filterTextOn,
                  ]}
                >
                  Priority {priority.length}
                </Text>
              </Pressable>
            </View>
          </EnterUp>

          {filter === "all" ? (
            <>
              {showPriority ? renderSection("Priority", priority) : null}
              {showInterested ? renderSection("Saved", interested) : null}
            </>
          ) : (
            renderSection("Priority", priorityOnly)
          )}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: {
    height: 56,
    paddingHorizontal: parseInt(space.screenX, 10),
    justifyContent: "center",
  },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.72,
    color: colors.ink,
  },
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 16,
    gap: 24,
  },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  filterChip: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    justifyContent: "center",
  },
  filterChipOn: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  filterText: { fontSize: 13, fontWeight: "500", color: colors.ink },
  filterTextOn: { color: colors.surface },
  section: { gap: 12, flexShrink: 0 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    color: colors.muted,
  },
  card: {
    borderRadius: parseInt(radius.card, 10),
    backgroundColor: colors.surface,
    overflow: "hidden",
    flexShrink: 0,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, padding: 24 },
  stateTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 20,
    fontWeight: "600",
    color: colors.ink,
  },
  stateBody: { fontSize: 14, color: colors.muted, textAlign: "center" },
  retry: {
    marginTop: 8,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.ink,
    justifyContent: "center",
  },
  retryText: { color: colors.surface, fontWeight: "600" },
  emptyWrap: {
    flex: 1,
    paddingHorizontal: parseInt(space.screenX, 10),
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    paddingBottom: 48,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIconMark: { fontSize: 28, color: colors.muted },
  emptyTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 26,
    fontWeight: "600",
    color: colors.ink,
    textAlign: "center",
  },
  emptyBody: {
    fontSize: parseInt(fontSize.body, 10),
    lineHeight: 23,
    color: colors.muted,
    textAlign: "center",
    maxWidth: 300,
  },
  cta: {
    marginTop: 16,
    width: "100%",
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { color: colors.surface, fontWeight: "600", fontSize: 16 },
});