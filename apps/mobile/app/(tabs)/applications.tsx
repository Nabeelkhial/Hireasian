import { useLive } from "@/lib/live/useLive";
import { OFFLINE_USER_MESSAGE, userFacingApiError } from "@/lib/apiErrors";
import { OfflineBanner } from "@/components/ui/OfflineBanner";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { isLikelyOfflineError } from "@/lib/network";
import { JobListRow } from "@/components/list/JobListRow";
import { joinMeta, postedAge } from "@/lib/jobs/format";
import { EnterUp } from "@/components/job/EnterUp";
import { DataState } from "@/components/ui/DataState";
import { CountUp } from "@/components/motion/CountUp";
import { SegmentedControl, type SegmentOption } from "@/components/ui/SegmentedControl";
import { apiGet, apiPatch } from "@/lib/api";
import {
  TRACKER_ACTIVE,
  TRACKER_GROUP_ORDER,
  TRACKER_STATUS_LABEL,
  TRACKER_STATUS_NOTE,
  trackerStatusDot,
  type TrackerStatus,
} from "@/lib/applications/tracker";
import { hapticLight, hapticSuccess } from "@/lib/haptics";
import { DURATION } from "@/lib/motion/easing";
import { useSessionGate } from "@/lib/session/hydration";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

type ApplicationItem = {
  id: string;
  job_id: string;
  status: TrackerStatus;
  mode: string;
  job: {
    title: string;
    company_name: string;
    location: string | null;
  };
  created_at?: string | null;
};

type ApplicationListResponse = {
  data: ApplicationItem[];
  meta: {
    count: number;
    submitted_unconfirmed_count?: number;
  };
};

type ViewMode = "list" | "pipeline";

const NEEDS_YOU: TrackerStatus[] = ["needs_candidate_review", "requires_human", "awaiting_approval", "submitted_unconfirmed"];

const VIEW_OPTIONS: readonly SegmentOption<ViewMode>[] = [
  { key: "list", label: "List", accessibilityLabel: "List view" },
  { key: "pipeline", label: "Pipeline", accessibilityLabel: "Pipeline view" },
];

/** Stagger index capped so long lists don't feel slow (35ms steps). */
function stagger(i: number): number {
  return Math.min(i, 8) * DURATION.stagger;
}

export default function ApplicationsScreen() {
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const gate = useSessionGate();
  const accessToken = gate.phase === "ready" ? gate.accessToken : null;
  const [items, setItems] = useState<ApplicationItem[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "empty" | "error" | "signed_out">(
    "loading",
  );
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [view, setView] = useState<ViewMode>("list");

  const gatePhase = gate.phase;
  const load = useCallback(async () => {
    if (gatePhase === "hydrating") {
      setStatus("loading");
      return;
    }
    if (gatePhase === "signed_out" || gatePhase !== "ready") {
      setStatus("signed_out");
      setItems([]);
      return;
    }
    // Refocus keeps the list on screen; only a first load shows the skeleton.
    setStatus((s) => (s === "ready" ? s : "loading"));
    setError(null);
    try {
      const body = await apiGet<ApplicationListResponse>("/api/v1/applications");
      setItems(body.data);
      setOffline(false);
      setStatus(body.data.length ? "ready" : "empty");
    } catch (e) {
      if (isLikelyOfflineError(e)) {
        // Offline keeps whatever list we already have, read-only.
        setOffline(true);
        setStatus((s) => (s === "ready" ? s : "error"));
        setError(OFFLINE_USER_MESSAGE);
        return;
      }
      const message = userFacingApiError(e, "Couldn't load applications. Try again.");
      if (message.toLowerCase().includes("authorization") || message.includes("401")) {
        setStatus("signed_out");
        return;
      }
      setError(message);
      setStatus("error");
    }
  }, [gatePhase]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  // Live: refetch in place; the list stays mounted and re-sorts.
  useLive("application.status_changed", () => void load());

  const activeCount = useMemo(
    () => items.filter((a) => TRACKER_ACTIVE.includes(a.status)).length,
    [items],
  );

  const appliedCount = useMemo(() => items.filter((a) => a.status === "applied").length, [items]);
  const needsYouCount = useMemo(
    () => items.filter((a) => NEEDS_YOU.includes(a.status)).length,
    [items],
  );

  const unconfirmed = useMemo(
    () => items.filter((a) => a.status === "submitted_unconfirmed"),
    [items],
  );

  const groups = useMemo(() => {
    return TRACKER_GROUP_ORDER.map((st) => ({
      status: st,
      label: TRACKER_STATUS_LABEL[st],
      dot: trackerStatusDot(st, theme),
      items: items.filter((a) => a.status === st),
    })).filter((g) => g.items.length > 0);
  }, [items, theme]);

  const onRowPress = (app: ApplicationItem) => {
    if (app.status === "awaiting_approval") {
      router.push({
        pathname: "/apply/preview/[id]",
        params: { id: app.id },
      });
      return;
    }
    if (app.status === "approved") {
      router.push({
        pathname: "/apply/assisted/[id]",
        params: { id: app.job_id, applicationId: app.id },
      });
      return;
    }
    if (app.status === "submitted_unconfirmed") {
      if (offline) {
        Alert.alert("You're offline", "Confirming needs a connection. Your list is read-only until you're back.");
        return;
      }
      Alert.alert(
        "Confirm you applied",
        "We only mark Applied after you confirm or a confirmation email arrives.",
        [
          { text: "Not yet", style: "cancel" },
          {
            text: "Open employer form",
            onPress: () =>
              router.push({
                pathname: "/apply/assisted/[id]",
                params: { id: app.job_id, applicationId: app.id },
              }),
          },
          {
            text: "No, I didn’t",
            style: "destructive",
            onPress: () => void markNotApplied(app.id),
          },
          {
            text: "Yes, I applied",
            onPress: () => void confirmApplied(app.id),
          },
        ],
      );
      return;
    }
    router.push({ pathname: "/application/[id]", params: { id: app.id } });
  };

  const confirmApplied = async (applicationId: string) => {
    try {
      await apiPatch(`/api/v1/applications/${applicationId}`, {
        status: "applied",
        confirmed: true,
      });
      hapticSuccess();
      await load();
    } catch (e) {
      Alert.alert(
        "Couldn’t update",
        userFacingApiError(e, "Try again"),
      );
    }
  };

  const markNotApplied = async (applicationId: string) => {
    try {
      await apiPatch(`/api/v1/applications/${applicationId}`, {
        status: "not_applied",
      });
      hapticLight();
      await load();
    } catch (e) {
      Alert.alert(
        "Couldn’t update",
        userFacingApiError(e, "Try again"),
      );
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Applications
        </Text>
      </View>

      {status === "loading" ? (
        <ListSkeleton label="Loading your applications" />
      ) : null}

      {status === "error" ? (
        <DataState
          kind={offline ? "offline" : "error"}
          title={offline ? "You're offline" : "Couldn’t load applications"}
          body={error || "Something went wrong."}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : null}

      {status === "signed_out" ? (
        <DataState
          kind="empty"
          title="Sign in to track applications"
          body="Finish onboarding so prepared applications show up here. Applied is never marked without your confirm."
          actionLabel="Get started"
          onAction={() => router.push("/welcome")}
        />
      ) : null}

      {status === "empty" ? (
        <DataState
          kind="empty"
          title="No applications yet"
          body="When you apply, every step shows up here with proof. Autonomous submits need explicit consent first. Nothing is marked Applied until you confirm."
          actionLabel="Find jobs"
          onAction={() => router.push("/(tabs)/discover")}
          secondaryLabel="Autonomous apply audit"
          onSecondary={() => router.push("/autonomous-apply")}
        />
      ) : null}

      {status === "ready" ? (
        <>
          {offline ? <OfflineBanner /> : null}
          <EnterUp>
            <View style={styles.statsRow}>
              {[
                { label: "Active", value: activeCount },
                { label: "Applied", value: appliedCount },
                { label: "Needs you", value: needsYouCount },
              ].map((st, i) => (
                <View key={st.label} style={[styles.statCard, i > 0 && styles.statDivider]}>
                  <CountUp style={[styles.statNum, st.label === "Needs you" && st.value > 0 && { color: theme.jade }]} value={st.value} />
                  <Text style={styles.statLabel}>{st.label}</Text>
                </View>
              ))}
            </View>
          </EnterUp>

          {unconfirmed.length > 0 ? (
            <EnterUp delayMs={stagger(2)}>
              <View style={styles.nudgeBanner} accessibilityRole="summary">
                <Text style={styles.nudgeTitle}>
                  {unconfirmed.length === 1
                    ? "1 application needs confirmation"
                    : `${unconfirmed.length} applications need confirmation`}
                </Text>
                <Text style={styles.nudgeBody}>
                  We only mark Applied after you confirm or a confirmation email arrives — never
                  automatically. Tap a row to confirm or mark not applied.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Confirm first unconfirmed application"
                  onPress={() => onRowPress(unconfirmed[0])}
                  style={styles.nudgeCta}
                >
                  <Text style={styles.nudgeCtaText}>Review now</Text>
                </Pressable>
              </View>
            </EnterUp>
          ) : null}

          <View style={styles.viewToggle}>
            <SegmentedControl
              options={VIEW_OPTIONS}
              value={view}
              onChange={setView}
              accessibilityLabel="View"
            />
          </View>

          {view === "list" ? (
            <ScrollView
              key="list"
              contentContainerStyle={[
                styles.scroll,
                { paddingBottom: insets.bottom + 24 },
              ]}
              showsVerticalScrollIndicator={false}
            >
              {groups.map((g, gi) => (
                <EnterUp key={g.status} delayMs={stagger(gi)} style={styles.group}>
                  <View style={styles.groupHead}>
                    <View style={[styles.dot, { backgroundColor: g.dot }]} />
                    <Text style={styles.groupTitle}>
                      {g.label} · {g.items.length}
                    </Text>
                  </View>
                  <View style={styles.card}>
                    {g.items.map((app, idx) => (
                      <JobListRow
                        key={app.id}
                        title={app.job.title}
                        companyName={app.job.company_name}
                        subtitle={joinMeta(app.job.company_name, app.job.location, postedAge(app.created_at))}
                        hint={TRACKER_STATUS_NOTE[app.status]}
                        isLast={idx === g.items.length - 1}
                        onPress={() => onRowPress(app)}
                      />
                    ))}
                  </View>
                </EnterUp>
              ))}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open autonomous apply consent and audit"
                onPress={() => router.push("/autonomous-apply")}
                style={styles.auditBanner}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.auditTitle}>Autonomous apply</Text>
                  <Text style={styles.auditBody}>Consent, pause and audit trail</Text>
                </View>
                <Text style={styles.auditChevron}>›</Text>
              </Pressable>
            </ScrollView>
          ) : (
            <ScrollView
              key="pipeline"
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[
                styles.pipeScroll,
                { paddingBottom: insets.bottom + 24 },
              ]}
            >
              {groups.map((g, gi) => (
                <EnterUp key={g.status} delayMs={stagger(gi)} style={styles.pipeCol}>
                  <View style={styles.pipeHead}>
                    <View style={[styles.dot, { backgroundColor: g.dot }]} />
                    <Text style={styles.pipeTitle}>{g.label}</Text>
                    <Text style={styles.pipeCount}>{g.items.length}</Text>
                  </View>
                  {g.items.map((app) => (
                    <Pressable
                      key={app.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${app.job.title} at ${app.job.company_name}, ${TRACKER_STATUS_NOTE[app.status]}`}
                      onPress={() => onRowPress(app)}
                      style={styles.pipeCard}
                    >
                      <Text style={styles.pipeRole}>{app.job.title}</Text>
                      <Text style={styles.pipeCo}>{app.job.company_name}</Text>
                      <Text style={styles.pipeNote}>
                        {TRACKER_STATUS_NOTE[app.status]}
                      </Text>
                    </Pressable>
                  ))}
                </EnterUp>
              ))}
            </ScrollView>
          )}
        </>
      ) : null}
    </View>
  );
}

function makeStyles(theme: ThemeColors) {
  const screenX = parseInt(space.screenX, 10);
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.paper },
    header: {
      height: 56,
      paddingHorizontal: screenX,
      justifyContent: "center",
    },
    title: { fontFamily: "SpaceGrotesk_700Bold", fontSize: 28, fontWeight: "700", color: theme.ink },
    nudgeBanner: {
      marginTop: 12,
      marginHorizontal: screenX,
      padding: 16,
      borderRadius: radii.button,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.danger,
      gap: 8,
      flexShrink: 0,
    },
    nudgeTitle: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
    nudgeBody: { fontSize: fontSizes.small, lineHeight: 19, color: theme.muted },
    nudgeCta: {
      marginTop: 4,
      minHeight: 44,
      borderRadius: radii.button,
      backgroundColor: theme.jade,
      alignItems: "center",
      justifyContent: "center",
    },
    nudgeCtaText: { color: theme.paper, fontWeight: "600", fontSize: fontSizes.body },
    auditBanner: { flexDirection: "row", alignItems: "center", marginTop: 8, padding: 16, borderRadius: 20, backgroundColor: theme.surface },
    auditTitle: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.body,
      fontWeight: "600",
      color: theme.ink,
    },
    auditBody: { fontSize: fontSizes.small, lineHeight: 18, color: theme.muted },
    statsRow: { flexDirection: "row", marginHorizontal: screenX, marginTop: 4, paddingVertical: 16, borderRadius: 20, backgroundColor: theme.surface },
    statCard: { flex: 1, alignItems: "center" },
    statNum: { fontFamily: "SpaceGrotesk_700Bold", fontSize: 28, lineHeight: 32, fontWeight: "700", color: theme.ink, fontVariant: ["tabular-nums"] },
    statDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: theme.line },
    auditChevron: { fontSize: 24, color: theme.muted },
    statLabel: { fontSize: fontSizes.small, color: theme.muted, marginTop: 2 },
    viewToggle: {
      marginTop: 16,
      marginHorizontal: screenX,
      flexShrink: 0,
    },
    scroll: {
      paddingHorizontal: screenX,
      paddingTop: 16,
      gap: 24,
    },
    group: { gap: 8, flexShrink: 0 },
    groupHead: { flexDirection: "row", alignItems: "center", gap: 8 },
    dot: { width: 8, height: 8, borderRadius: radii.tag },
    groupTitle: {
      fontSize: fontSizes.label,
      fontWeight: "600",
      letterSpacing: 0.96,
      textTransform: "uppercase",
      color: theme.muted,
    },
    card: {
      borderRadius: 20,
      backgroundColor: theme.surface,
      overflow: "hidden",
      flexShrink: 0,
    },
    pipeScroll: {
      paddingHorizontal: screenX,
      paddingTop: 16,
      gap: 12,
    },
    pipeCol: {
      width: 220,
      padding: 12,
      borderRadius: radii.button,
      backgroundColor: theme.line,
      gap: 8,
      flexShrink: 0,
      alignSelf: "flex-start",
    },
    pipeHead: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 4,
      paddingHorizontal: 4,
    },
    pipeTitle: { fontSize: fontSizes.small, fontWeight: "600", color: theme.ink, flex: 1 },
    pipeCount: { fontSize: fontSizes.small, color: theme.muted },
    pipeCard: {
      padding: 12,
      minHeight: 44,
      borderRadius: radii.button,
      backgroundColor: theme.surface,
      gap: 4,
      flexShrink: 0,
    },
    pipeRole: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
    pipeCo: { fontSize: fontSizes.label, color: theme.muted },
    pipeNote: { fontSize: fontSizes.label, fontWeight: "600", color: theme.jade },
  });
}
