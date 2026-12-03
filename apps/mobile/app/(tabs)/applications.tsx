import { BrandLoader } from "@/components/brand/BrandLoader";
import { JobListRow } from "@/components/list/JobListRow";
import { EnterUp } from "@/components/job/EnterUp";
import { DataState } from "@/components/ui/DataState";
import { apiGet, apiPatch } from "@/lib/api";
import {
  TRACKER_ACTIVE,
  TRACKER_GROUP_ORDER,
  TRACKER_STATUS_DOT,
  TRACKER_STATUS_LABEL,
  TRACKER_STATUS_NOTE,
  type TrackerStatus,
} from "@/lib/applications/tracker";
import { useSessionStore } from "@/stores/session";
import { colors, fontSize, radius, space } from "@hireasian/tokens";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
};

type ApplicationListResponse = {
  data: ApplicationItem[];
  meta: {
    count: number;
    submitted_unconfirmed_count?: number;
  };
};

type ViewMode = "list" | "pipeline";

export default function ApplicationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [items, setItems] = useState<ApplicationItem[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "empty" | "error" | "signed_out">(
    "loading",
  );
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>("list");

  const load = useCallback(async () => {
    if (!accessToken) {
      setStatus("signed_out");
      setItems([]);
      return;
    }
    setStatus("loading");
    setError(null);
    try {
      const body = await apiGet<ApplicationListResponse>("/api/v1/applications");
      setItems(body.data);
      setStatus(body.data.length ? "ready" : "empty");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Network error";
      if (message.toLowerCase().includes("authorization") || message.includes("401")) {
        setStatus("signed_out");
        return;
      }
      setError(message);
      setStatus("error");
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const activeCount = useMemo(
    () => items.filter((a) => TRACKER_ACTIVE.includes(a.status)).length,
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
      dot: TRACKER_STATUS_DOT[st],
      items: items.filter((a) => a.status === st),
    })).filter((g) => g.items.length > 0);
  }, [items]);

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
      await load();
    } catch (e) {
      Alert.alert(
        "Couldn’t update",
        e instanceof Error ? e.message : "Try again",
      );
    }
  };

  const markNotApplied = async (applicationId: string) => {
    try {
      await apiPatch(`/api/v1/applications/${applicationId}`, {
        status: "not_applied",
      });
      await load();
    } catch (e) {
      Alert.alert(
        "Couldn’t update",
        e instanceof Error ? e.message : "Try again",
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
        <BrandLoader variant="screen" label="Loading your applications…" />
      ) : null}

      {status === "error" ? (
        <DataState
          kind="error"
          title="Couldn’t load applications"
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
          body="When you apply, every step shows up here with proof. Autonomous submits need explicit consent first."
          actionLabel="Find jobs"
          onAction={() => router.push("/(tabs)/discover")}
        />
      ) : null}

      {status === "ready" ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open autonomous apply consent and audit"
            onPress={() => router.push("/autonomous-apply")}
            style={styles.auditBanner}
          >
            <Text style={styles.auditTitle}>Autonomous apply audit</Text>
            <Text style={styles.auditBody}>
              Consent, work authorisation you stated, pause/revoke — never inferred.
            </Text>
          </Pressable>
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statNum}>{activeCount}</Text>
              <Text style={styles.statLabel}>Active</Text>
            </View>
          </View>

          {unconfirmed.length > 0 ? (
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
          ) : null}

          <View
            style={styles.viewToggle}
            accessibilityRole="radiogroup"
            accessibilityLabel="View"
          >
            {(["list", "pipeline"] as const).map((mode) => (
              <Pressable
                key={mode}
                accessibilityRole="radio"
                accessibilityState={{ selected: view === mode }}
                onPress={() => setView(mode)}
                style={[styles.viewBtn, view === mode && styles.viewBtnOn]}
              >
                <Text style={styles.viewBtnText}>
                  {mode === "list" ? "List" : "Pipeline"}
                </Text>
              </Pressable>
            ))}
          </View>

          {view === "list" ? (
            <ScrollView
              contentContainerStyle={[
                styles.scroll,
                { paddingBottom: insets.bottom + 24 },
              ]}
              showsVerticalScrollIndicator={false}
            >
              {groups.map((g) => (
                <EnterUp key={g.status} style={styles.group}>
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
                        subtitle={`${app.job.company_name} · ${TRACKER_STATUS_NOTE[app.status]}`}
                        isLast={idx === g.items.length - 1}
                        onPress={() => onRowPress(app)}
                      />
                    ))}
                  </View>
                </EnterUp>
              ))}
            </ScrollView>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[
                styles.pipeScroll,
                { paddingBottom: insets.bottom + 24 },
              ]}
            >
              {groups.map((g) => (
                <View key={g.status} style={styles.pipeCol}>
                  <View style={styles.pipeHead}>
                    <View style={[styles.dot, { backgroundColor: g.dot }]} />
                    <Text style={styles.pipeTitle}>{g.label}</Text>
                    <Text style={styles.pipeCount}>{g.items.length}</Text>
                  </View>
                  {g.items.map((app) => (
                    <Pressable
                      key={app.id}
                      accessibilityRole="button"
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
                </View>
              ))}
            </ScrollView>
          )}
        </>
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
  nudgeBanner: {
    marginTop: 12,
    marginHorizontal: parseInt(space.screenX, 10),
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.danger,
    gap: 8,
    flexShrink: 0,
  },
  nudgeTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  nudgeBody: { fontSize: 13, lineHeight: 19, color: colors.muted },
  nudgeCta: {
    marginTop: 4,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  nudgeCtaText: { color: colors.surface, fontWeight: "600", fontSize: 14 },
  auditBanner: {
    marginHorizontal: parseInt(space.screenX, 10),
    marginBottom: 12,
    padding: 14,
    borderRadius: parseInt(radius.input, 10),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    gap: 4,
    flexShrink: 0,
  },
  auditTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 15,
    fontWeight: "600",
    color: colors.ink,
  },
  auditBody: { fontSize: 13, lineHeight: 18, color: colors.muted },
  statsRow: {
    flexDirection: "row",
    paddingHorizontal: parseInt(space.screenX, 10),
    gap: 12,
  },
  statCard: {
    flex: 1,
    maxWidth: 120,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  statNum: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: 28,
    fontWeight: "700",
    color: colors.ink,
  },
  statLabel: { fontSize: 12, color: colors.muted, marginTop: 2 },
  viewToggle: {
    marginTop: 16,
    marginHorizontal: parseInt(space.screenX, 10),
    flexDirection: "row",
    padding: 4,
    borderRadius: 14,
    backgroundColor: colors.line,
    gap: 4,
  },
  viewBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  viewBtnOn: {
    backgroundColor: colors.surface,
    shadowColor: colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  viewBtnText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 16,
    gap: 24,
  },
  group: { gap: 8, flexShrink: 0 },
  groupHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  groupTitle: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    color: colors.muted,
  },
  card: {
    borderRadius: 16,
    backgroundColor: colors.surface,
    overflow: "hidden",
    flexShrink: 0,
  },
  pipeScroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 16,
    gap: 12,
  },
  pipeCol: {
    width: 220,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.line,
    gap: 8,
    flexShrink: 0,
  },
  pipeHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
    paddingHorizontal: 4,
  },
  pipeTitle: { fontSize: 13, fontWeight: "600", color: colors.ink, flex: 1 },
  pipeCount: { fontSize: 13, color: colors.muted },
  pipeCard: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.surface,
    gap: 4,
    flexShrink: 0,
  },
  pipeRole: { fontSize: 14, fontWeight: "600", color: colors.ink },
  pipeCo: { fontSize: 12, color: colors.muted },
  pipeNote: { fontSize: 12, fontWeight: "600", color: colors["jade-dark"] },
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