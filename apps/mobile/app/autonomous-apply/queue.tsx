import { DataState } from "@/components/ui/DataState";
import {
  cancelApplication,
  fetchQueue,
  type QueueItem,
} from "@/lib/autonomous-apply/api";
import {
  TRACKER_STATUS_LABEL,
  TRACKER_STATUS_NOTE,
  type TrackerStatus,
} from "@/lib/applications/tracker";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { fontSize, radius, space } from "@hireasian/tokens";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function labelFor(status: string): string {
  return TRACKER_STATUS_LABEL[status as TrackerStatus] || status;
}

function noteFor(status: string): string {
  return TRACKER_STATUS_NOTE[status as TrackerStatus] || "";
}

const SECTION = parseInt(space.section, 10);
const SCREEN_X = parseInt(space.screenX, 10);
const CARD = parseInt(space.card, 10);

export default function AutonomousQueueScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [items, setItems] = useState<QueueItem[]>([]);
  const [paused, setPaused] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetchQueue();
      setItems(res.data || []);
      setPaused(Boolean(res.paused));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t load queue");
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onCancel = (item: QueueItem) => {
    Alert.alert(
      "Cancel this application?",
      "Only works before submission. Already submitted applications cannot be undone.",
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Cancel application",
          style: "destructive",
          onPress: async () => {
            try {
              await cancelApplication(item.id);
              await load();
            } catch (e) {
              Alert.alert("Couldn’t cancel", e instanceof Error ? e.message : "Try again");
            }
          },
        },
      ],
    );
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: insets.top + SECTION,
        paddingBottom: insets.bottom + SECTION,
        paddingHorizontal: SCREEN_X,
        gap: CARD,
      }}
    >
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={styles.backHit}>
        <Text style={styles.back}>Back</Text>
      </Pressable>
      <Text style={styles.title}>Application queue</Text>
      <Text style={styles.body}>
        {paused
          ? "Autonomous apply is paused — queued work won’t submit until you resume."
          : "Live statuses from the server. Evidence appears only when it exists."}
      </Text>

      {loading ? (
        <ActivityIndicator
          color={colors.jade}
          accessibilityRole="progressbar"
          accessibilityLabel="Loading application queue"
        />
      ) : null}
      {!loading && error ? (
        <View style={styles.bleed}>
          <DataState
            kind="error"
            title="Couldn’t load queue"
            body={error}
            actionLabel="Retry"
            onAction={() => void load()}
          />
        </View>
      ) : null}

      {!loading && !error && items.length === 0 ? (
        <View style={styles.bleed}>
          <DataState
            kind="empty"
            title="No autonomous applications yet"
            body="When autonomous mode is on, swiping interested/priority on an eligible HireAsian employer job will appear here."
            actionLabel="Autonomous apply settings"
            onAction={() => router.replace("/autonomous-apply")}
          />
        </View>
      ) : null}

      {items.map((item) => {
        const canCancel = [
          "queued",
          "preparing",
          "ready",
          "needs_candidate_review",
          "failed_retryable",
        ].includes(item.status);
        return (
          <View key={item.id} style={styles.card}>
            <Text style={styles.value}>
              {item.job?.title || "Role"} · {item.job?.company_name || "Company"}
            </Text>
            <Text style={styles.meta}>
              {item.job?.location || "Location unknown"} · channel{" "}
              {item.adapter_id || item.submission_channel || "—"}
            </Text>
            <Text style={styles.status}>{labelFor(item.status)}</Text>
            <Text style={styles.meta}>{item.candidate_action || noteFor(item.status)}</Text>
            {item.match?.overall_score != null ? (
              <Text style={styles.meta}>
                Match {item.match.overall_score}
                {item.match.data_limitations?.length
                  ? ` · limitations: ${item.match.data_limitations.slice(0, 2).join("; ")}`
                  : ""}
              </Text>
            ) : null}
            {item.provider_reference ? (
              <Text style={styles.meta}>Evidence ref: {item.provider_reference}</Text>
            ) : (
              <Text style={styles.meta}>No provider evidence yet</Text>
            )}
            {item.attempt_count != null && item.attempt_count > 0 ? (
              <Text style={styles.meta}>
                Submission attempts: {item.attempt_count}
                {item.attempts?.[item.attempts.length - 1]?.status
                  ? ` · latest ${item.attempts[item.attempts.length - 1].status}`
                  : ""}
              </Text>
            ) : (
              <Text style={styles.meta}>No submission attempts recorded yet</Text>
            )}
            {item.resume_snapshot?.resume_text_hash ? (
              <Text style={styles.meta}>
                Resume snapshot {(String(item.resume_snapshot.resume_text_hash) || "").slice(0, 10)}…
              </Text>
            ) : null}
            {canCancel ? (
              <Pressable style={styles.cancelBtn} onPress={() => onCancel(item)}>
                <Text style={styles.cancelText}>Cancel before submit</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  backHit: { minHeight: 44, justifyContent: "center" },
  back: { fontSize: parseInt(fontSize.body, 10), color: colors.jade, fontWeight: "600" },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: parseInt(fontSize.title, 10),
    color: colors.ink,
  },
  body: { fontSize: parseInt(fontSize.body, 10), color: colors.muted, lineHeight: 22 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: parseInt(radius.card, 10),
    borderWidth: 1,
    borderColor: colors.line,
    padding: parseInt(space.card, 10),
    gap: 6,
  },
  value: { fontSize: parseInt(fontSize.lead, 10), color: colors.ink, fontWeight: "700" },
  status: { fontSize: parseInt(fontSize.body, 10), color: colors.jade, fontWeight: "700", marginTop: 4 },
  meta: { fontSize: parseInt(fontSize.small, 10), color: colors.muted, lineHeight: 18 },
  error: { color: colors.danger, fontSize: parseInt(fontSize.body, 10) },
  link: { color: colors.jade, fontWeight: "600", marginTop: 8 },
  bleed: { marginHorizontal: -SCREEN_X },
  cancelBtn: {
    marginTop: 8,
    minHeight: 44,
    borderRadius: parseInt(radius.button, 10),
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: { color: colors.ink, fontWeight: "600" },
});
