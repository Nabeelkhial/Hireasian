import { userFacingApiError } from "@/lib/apiErrors";
import { JobListRow } from "@/components/list/JobListRow";
import { DataState } from "@/components/ui/DataState";
import { Glance } from "@/components/ui/Glance";
import { StatusPill } from "@/components/ui/StatusPill";
import { humanEnum, joinMeta, postedAge } from "@/lib/jobs/format";
import {
  cancelApplication,
  fetchQueue,
  type QueueItem,
} from "@/lib/autonomous-apply/api";
import {
  TRACKER_STATUS_NOTE,
  type TrackerStatus,
} from "@/lib/applications/tracker";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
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
import { fontSizes, radii } from "@/lib/theme/type";

function noteFor(status: string): string {
  return TRACKER_STATUS_NOTE[status as TrackerStatus] || "";
}

/** "greenhouse_api" → "Sent via Greenhouse"; internal adapter ids never reach the screen raw. */
function viaChannel(id: string | null | undefined): string | null {
  const name = humanEnum(id?.replace(/_(api|adapter|form|apply)$/i, ""));
  return name ? `Sent via ${name}` : null;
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
      setError(userFacingApiError(e, "Couldn’t load queue"));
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
              Alert.alert("Couldn’t cancel", userFacingApiError(e, "Try again"));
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
          ? "Autonomous apply is paused. Nothing queued will send until you resume."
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
            body="When autonomous mode is on, swiping interested/priority on an eligible OpenJobClaw employer job will appear here."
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
            <JobListRow
              title={item.job?.title || "Role"}
              companyName={item.job?.company_name || "Company"}
              subtitle={joinMeta(item.job?.company_name, item.job?.location, postedAge(item.updated_at))}
              onPress={() => router.push({ pathname: "/job/[id]", params: { id: item.job_id } })}
              isLast
            />
            <View style={styles.cardBody}>
              <StatusPill status={item.status} />
              {item.candidate_action || noteFor(item.status) ? (
                <Text style={styles.body}>{item.candidate_action || noteFor(item.status)}</Text>
              ) : null}
              <Glance
                label="Application details"
                rows={[
                  {
                    icon: "🎯",
                    text:
                      item.match?.overall_score != null ? `${item.match.overall_score}% match` : null,
                  },
                  {
                    icon: "📨",
                    text: viaChannel(item.adapter_id || item.submission_channel),
                  },
                  {
                    icon: "🔁",
                    text: item.attempt_count
                      ? `${item.attempt_count} submission attempt${item.attempt_count > 1 ? "s" : ""}${
                          item.attempts?.[item.attempts.length - 1]?.status
                            ? ` · latest ${humanEnum(item.attempts[item.attempts.length - 1].status)?.toLowerCase()}`
                            : ""
                        }`
                      : null,
                  },
                  {
                    icon: "🧾",
                    text: item.provider_reference ? `Employer reference ${item.provider_reference}` : null,
                  },
                ]}
              />
              {item.match?.data_limitations?.length ? (
                <Text style={styles.meta}>
                  Match limits: {item.match.data_limitations.slice(0, 2).join("; ")}
                </Text>
              ) : null}
            {canCancel ? (
              <Pressable accessibilityRole="button" style={styles.cancelBtn} onPress={() => onCancel(item)}>
                <Text style={styles.cancelText}>Cancel before submit</Text>
              </Pressable>
            ) : null}
            </View>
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
  back: { fontSize: fontSizes.body, color: colors.jade, fontWeight: "600" },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: fontSizes.title,
    color: colors.ink,
  },
  body: { fontSize: fontSizes.body, color: colors.muted, lineHeight: 22 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  cardBody: { paddingHorizontal: CARD, paddingBottom: CARD, gap: 10 },
  meta: { fontSize: fontSizes.small, color: colors.muted, lineHeight: 18 },
  error: { color: colors.danger, fontSize: fontSizes.body },
  link: { color: colors.jade, fontWeight: "600", marginTop: 8 },
  bleed: { marginHorizontal: -SCREEN_X },
  cancelBtn: {
    marginTop: 8,
    minHeight: 44,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: { color: colors.ink, fontWeight: "600" },
});
