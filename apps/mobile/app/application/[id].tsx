import { EnterUp } from "@/components/job/EnterUp";
import { apiGet, apiPatch } from "@/lib/api";
import {
  TRACKER_STATUS_DOT,
  TRACKER_STATUS_LABEL,
  type TrackerStatus,
} from "@/lib/applications/tracker";
import { colors, radius, space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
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

type PublicInterview = {
  id: string;
  scheduled_at: string | null;
  ends_at?: string | null;
  interview_type?: string;
  status: string;
  cancelled_at?: string | null;
  updated_at?: string | null;
  note?: string;
};

type InterviewStatusPayload = {
  has_interview: boolean;
  interviews: PublicInterview[];
};

type Detail = {
  id: string;
  job_id: string;
  status: TrackerStatus;
  mode: string;
  confirmed: boolean;
  created_at: string;
  approved_at?: string | null;
  package: {
    cover_letter?: string;
    resume_excerpt?: string;
    resume_headline?: string;
  };
  job: {
    title: string;
    company_name: string;
    location: string | null;
    apply_url?: string | null;
  };
  resume_markdown?: string;
};

function fmt(iso?: string | null) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString(undefined, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function ApplicationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Detail | null>(null);
  const [interviews, setInterviews] = useState<PublicInterview[]>([]);
  const [interviewNote, setInterviewNote] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(async () => {
    if (!id) return;
    setStatus("loading");
    try {
      const [res, interviewRes] = await Promise.all([
        apiGet<{ data: Detail }>(`/api/v1/applications/${id}`),
        apiGet<{ data: InterviewStatusPayload; note?: string }>(
          `/api/v1/applications/${id}/interview-status`,
        ),
      ]);
      setData(res.data);
      setInterviews(interviewRes.data.interviews ?? []);
      const providerHint =
        interviewRes.data.interviews?.find((row) =>
          row.note?.toLowerCase().includes("configured provider"),
        )?.note ?? null;
      setInterviewNote(
        providerHint
          ? "Invitations are not emailed without a configured provider"
          : null,
      );
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const timeline = useMemo(() => {
    if (!data) return [];
    const items: { title: string; meta: string }[] = [];
    if (data.status === "applied") {
      items.push({
        title: data.confirmed ? "Confirmed" : "Applied",
        meta: data.confirmed ? "Confirmed by you or email" : "Marked applied",
      });
    }
    if (data.status === "submitted_unconfirmed" || data.status === "applied") {
      items.push({
        title: "Submitted",
        meta: "On the employer site — awaiting proof if unconfirmed",
      });
    }
    if (data.approved_at) {
      items.push({ title: "Approved package", meta: fmt(data.approved_at) });
    }
    items.push({
      title: "Prepared",
      meta: `${fmt(data.created_at)} · ${data.mode} mode`,
    });
    return items;
  }, [data]);

  const confirmApplied = async () => {
    if (!data) return;
    try {
      await apiPatch(`/api/v1/applications/${data.id}`, {
        status: "applied",
        confirmed: true,
      });
      await load();
    } catch (e) {
      Alert.alert("Couldn’t update", e instanceof Error ? e.message : "Try again");
    }
  };

  const coverWords = (data?.package?.cover_letter || "").trim().split(/\s+/).filter(Boolean)
    .length;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={styles.backBtn}
        >
          <Text style={styles.backMark}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Application</Text>
        <View style={{ width: 44 }} />
      </View>

      {status === "loading" ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.jade} />
        </View>
      ) : null}

      {status === "error" ? (
        <View style={styles.center}>
          <Text style={styles.stateTitle}>Couldn’t load application</Text>
          <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {status === "ready" && data ? (
        <>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <EnterUp>
              <Text style={styles.title}>{data.job.title}</Text>
              <Text style={styles.sub}>
                {data.job.company_name}
                {data.job.location ? ` · ${data.job.location}` : ""}
              </Text>
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: TRACKER_STATUS_DOT[data.status] + "22" },
                  ]}
                >
                  <Text style={[styles.badgeText, { color: TRACKER_STATUS_DOT[data.status] }]}>
                    {TRACKER_STATUS_LABEL[data.status] || data.status}
                  </Text>
                </View>
                {data.confirmed ? (
                  <Text style={styles.confirmNote}>Confirmed by you or email</Text>
                ) : null}
              </View>
            </EnterUp>

            <EnterUp delayMs={70} style={styles.section}>
              <Text style={styles.sectionLabel}>Timeline</Text>
              <View style={styles.card}>
                {timeline.map((t, i) => (
                  <View
                    key={`${t.title}-${i}`}
                    style={[styles.tlRow, i === timeline.length - 1 && styles.tlRowLast]}
                  >
                    <View style={styles.tlDot} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.tlTitle}>{t.title}</Text>
                      <Text style={styles.tlMeta}>{t.meta}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </EnterUp>

            {interviews.length > 0 ? (
              <EnterUp delayMs={100} style={styles.section}>
                <Text style={styles.sectionLabel}>Interviews</Text>
                <View style={styles.card}>
                  {interviews.map((row, i) => {
                    const label =
                      row.status === "cancelled"
                        ? "Cancelled"
                        : row.status === "scheduled"
                          ? "Scheduled"
                          : "Updated";
                    const when = fmt(row.scheduled_at);
                    const metaParts = [when, row.interview_type].filter(Boolean);
                    if (row.status === "cancelled" && row.cancelled_at) {
                      metaParts.push(`Cancelled ${fmt(row.cancelled_at)}`);
                    } else if (row.updated_at) {
                      metaParts.push(`Updated ${fmt(row.updated_at)}`);
                    }
                    return (
                      <View
                        key={row.id}
                        style={[styles.tlRow, i === interviews.length - 1 && styles.tlRowLast]}
                      >
                        <View
                          style={[
                            styles.tlDot,
                            row.status === "cancelled" && { backgroundColor: colors.muted },
                          ]}
                        />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={styles.tlTitle}>{label}</Text>
                          <Text style={styles.tlMeta}>{metaParts.join(" · ") || row.status}</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
                {interviewNote ? (
                  <Text style={styles.inviteNote}>{interviewNote}</Text>
                ) : null}
              </EnterUp>
            ) : null}

            <EnterUp delayMs={120} style={styles.section}>
              <Text style={styles.sectionLabel}>Documents</Text>
              <View style={styles.card}>
                <View style={styles.docRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.docTitle}>
                      {data.package.resume_headline || "Master resume excerpt"}
                    </Text>
                    <Text style={styles.docMeta} numberOfLines={2}>
                      {data.package.resume_excerpt || "Confirm resume facts to attach an excerpt."}
                    </Text>
                  </View>
                </View>
                <View style={[styles.docRow, styles.tlRowLast]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.docTitle}>Cover letter</Text>
                    <Text style={styles.docMeta}>
                      {coverWords ? `${coverWords} words` : "Not drafted"}
                    </Text>
                  </View>
                </View>
              </View>
            </EnterUp>

            <EnterUp delayMs={160} style={styles.section}>
              <Text style={styles.sectionLabel}>Job post snapshot</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({ pathname: "/job/[id]", params: { id: data.job_id } })
                }
                style={styles.linkCard}
              >
                <Text style={styles.docTitle}>Open saved job details</Text>
                <Text style={styles.docMeta}>Kept in case the posting is taken down</Text>
              </Pressable>
            </EnterUp>
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            {data.status === "awaiting_approval" ? (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({ pathname: "/apply/preview/[id]", params: { id: data.id } })
                }
                style={styles.primary}
              >
                <Text style={styles.primaryText}>Open preview</Text>
              </Pressable>
            ) : null}
            {data.status === "approved" || data.status === "submitted_unconfirmed" ? (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: "/apply/assisted/[id]",
                    params: { id: data.job_id, applicationId: data.id },
                  })
                }
                style={styles.primary}
              >
                <Text style={styles.primaryText}>
                  {data.status === "approved" ? "Submit on employer site" : "Reopen employer form"}
                </Text>
              </Pressable>
            ) : null}
            {data.status === "submitted_unconfirmed" ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void confirmApplied()}
                style={styles.secondary}
              >
                <Text style={styles.secondaryText}>Yes, I applied</Text>
              </Pressable>
            ) : null}
          </View>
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  backMark: { fontSize: 28, color: colors.ink, marginTop: -2 },
  headerTitle: { fontSize: 16, fontWeight: "600", color: colors.ink },
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingBottom: 24,
    gap: 24,
  },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 26,
    lineHeight: 30,
    color: colors.ink,
  },
  sub: { marginTop: 6, fontSize: 15, color: colors.muted },
  badgeRow: { marginTop: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 12, fontWeight: "600" },
  confirmNote: { fontSize: 12, color: colors.muted },
  inviteNote: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  section: { gap: 12, flexShrink: 0 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    color: colors.muted,
  },
  card: { borderRadius: 20, backgroundColor: colors.surface, overflow: "hidden" },
  tlRow: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  tlRowLast: { borderBottomWidth: 0 },
  tlDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.jade,
    marginTop: 6,
  },
  tlTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  tlMeta: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  docRow: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  docTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  docMeta: { marginTop: 2, fontSize: 13, color: colors.muted, lineHeight: 18 },
  linkCard: {
    borderRadius: 20,
    backgroundColor: colors.surface,
    padding: 16,
    gap: 4,
  },
  footer: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: 10,
  },
  primary: {
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: colors.surface, fontWeight: "600", fontSize: 16 },
  secondary: {
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { color: colors.ink, fontWeight: "600", fontSize: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  stateTitle: { fontSize: 16, color: colors.ink },
  retry: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.ink,
    justifyContent: "center",
  },
  retryText: { color: colors.surface, fontWeight: "600" },
});
