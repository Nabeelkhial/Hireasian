import { userFacingApiError } from "@/lib/apiErrors";
import { Glance } from "@/components/ui/Glance";
import { StatusPill } from "@/components/ui/StatusPill";
import { humanEnum, joinMeta, postedAge } from "@/lib/jobs/format";
import { BrandLoader } from "@/components/brand/BrandLoader";
import { EnterUp } from "@/components/job/EnterUp";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { apiGet, apiPatch } from "@/lib/api";
import {
  type TrackerStatus,
} from "@/lib/applications/tracker";
import { hapticSuccess } from "@/lib/haptics";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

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
  next_step?: string | null;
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

const startedLabel = (iso?: string | null) => {
  const age = postedAge(iso);
  return age ? (age === "Today" ? "Started today" : `Started ${age} ago`) : null;
};

type Stage = { key: string; label: string; done: boolean };

export default function ApplicationDetailScreen() {
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Detail | null>(null);
  const [interviews, setInterviews] = useState<PublicInterview[]>([]);
  const [interviewNote, setInterviewNote] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [confirming, setConfirming] = useState(false);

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
      meta: joinMeta(fmt(data.created_at), humanEnum(data.mode) && `${humanEnum(data.mode)} apply`),
    });
    return items;
  }, [data]);

  /** Status pills — "Applied" only lights up once the status is really applied. */
  const stages = useMemo<Stage[]>(() => {
    if (!data) return [];
    const submitted = data.status === "submitted_unconfirmed" || data.status === "applied";
    return [
      { key: "prepared", label: "Prepared", done: true },
      {
        key: "approved",
        label: "Approved",
        done: Boolean(data.approved_at) || data.status === "approved" || submitted,
      },
      { key: "submitted", label: "Submitted", done: submitted },
      { key: "applied", label: "Applied", done: data.status === "applied" },
    ];
  }, [data]);

  const confirmApplied = async () => {
    if (!data || confirming) return;
    setConfirming(true);
    try {
      await apiPatch(`/api/v1/applications/${data.id}`, {
        status: "applied",
        confirmed: true,
      });
      hapticSuccess();
      await load();
    } catch (e) {
      Alert.alert("Couldn’t update", userFacingApiError(e, "Try again"));
    } finally {
      setConfirming(false);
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
        <Text style={styles.headerTitle} accessibilityRole="header">
          Application
        </Text>
        <View style={{ width: 44 }} />
      </View>

      {status === "loading" ? (
        <BrandLoader variant="screen" label="Loading application…" />
      ) : null}

      {status === "error" ? (
        <DataState
          kind="error"
          title="Couldn’t load application"
          body="Check your connection and try again. Nothing was changed."
          actionLabel="Retry"
          onAction={() => void load()}
          secondaryLabel="Back to applications"
          onSecondary={() => router.back()}
        />
      ) : null}

      {status === "ready" && data ? (
        <>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <EnterUp>
              <Text style={styles.title}>{data.job.title}</Text>
              <Text style={styles.sub}>{data.job.company_name}</Text>
              <View style={styles.badgeRow}>
                <StatusPill status={data.status} />
              </View>
              <Glance
                style={{ marginTop: 16 }}
                rows={[
                  { icon: "📍", text: data.job.location },
                  { icon: "🗓", text: startedLabel(data.created_at) },
                  { icon: "🧭", text: humanEnum(data.mode) && `${humanEnum(data.mode)} apply` },
                  { icon: "✅", text: data.confirmed ? "Confirmed by you or email" : null },
                ]}
              />
            </EnterUp>

            <EnterUp delayMs={35} style={styles.section}>
              <Text style={styles.sectionLabel}>Progress</Text>
              <View
                style={styles.pillRow}
                accessibilityRole="list"
                accessibilityLabel="Application progress"
              >
                {stages.map((s) => (
                  <View
                    key={s.key}
                    accessibilityRole="text"
                    accessibilityLabel={`${s.label}: ${s.done ? "done" : "not yet"}`}
                    style={[styles.pill, s.done && styles.pillDone]}
                  >
                    <Text style={[styles.pillText, s.done && styles.pillTextDone]}>
                      {s.done ? "✓ " : ""}
                      {s.label}
                    </Text>
                  </View>
                ))}
              </View>
              {data.next_step ? <Text style={styles.inviteNote}>{data.next_step}</Text> : null}
              {data.status === "submitted_unconfirmed" ? (
                <Text style={styles.inviteNote}>
                  Applied is only marked after you confirm or a confirmation email arrives.
                </Text>
              ) : null}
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

            <EnterUp delayMs={100} style={styles.section}>
              <Text style={styles.sectionLabel}>Interviews</Text>
              {interviews.length > 0 ? (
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
                            row.status === "cancelled" && { backgroundColor: theme.muted },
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
              ) : (
                <View style={styles.emptyCard} accessibilityRole="summary">
                  <Text style={styles.emptyTitle}>No interviews yet</Text>
                  <Text style={styles.emptyBody}>
                    If the employer schedules one through OpenJobClaw, it shows up here. We
                    don’t guess interview dates from your status.
                  </Text>
                </View>
              )}
              {interviewNote ? (
                <Text style={styles.inviteNote}>{interviewNote}</Text>
              ) : null}
            </EnterUp>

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

          {data.status === "awaiting_approval" ||
          data.status === "approved" ||
          data.status === "requires_human" ||
          data.status === "submitted_unconfirmed" ? (
            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
              {data.status === "awaiting_approval" ? (
                <Button
                  label="Open preview"
                  variant="jade"
                  onPress={() =>
                    router.push({ pathname: "/apply/preview/[id]", params: { id: data.id } })
                  }
                />
              ) : null}
              {data.status === "approved" ||
              data.status === "requires_human" ||
              data.status === "submitted_unconfirmed" ? (
                <Button
                  label={
                    data.status === "submitted_unconfirmed"
                      ? "Reopen employer form"
                      : "Finish on employer site"
                  }
                  variant="jade"
                  onPress={() =>
                    router.push({
                      pathname: "/apply/assisted/[id]",
                      params: { id: data.job_id, applicationId: data.id },
                    })
                  }
                />
              ) : null}
              {data.status === "submitted_unconfirmed" ? (
                <Button
                  label="Yes, I applied"
                  variant="secondary"
                  loading={confirming}
                  onPress={() => void confirmApplied()}
                />
              ) : null}
            </View>
          ) : null}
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
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    backBtn: {
      width: 44,
      height: 44,
      borderRadius: radii.tag,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      alignItems: "center",
      justifyContent: "center",
    },
    backMark: { fontSize: fontSizes.headline, color: theme.ink, marginTop: -2 },
    headerTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: theme.ink },
    scroll: {
      paddingHorizontal: screenX,
      paddingBottom: 24,
      gap: 24,
    },
    title: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.title,
      lineHeight: 30,
      color: theme.ink,
    },
    sub: { marginTop: 6, fontSize: fontSizes.body, color: theme.muted },
    badgeRow: { marginTop: 12, flexDirection: "row", alignItems: "center", gap: 10 },
    inviteNote: { fontSize: fontSizes.small, color: theme.muted, lineHeight: 18 },
    section: { gap: 12, flexShrink: 0 },
    sectionLabel: {
      fontSize: fontSizes.label,
      fontWeight: "600",
      letterSpacing: 0.96,
      textTransform: "uppercase",
      color: theme.muted,
    },
    pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    pill: {
      minHeight: 32,
      paddingHorizontal: 12,
      borderRadius: radii.tag,
      borderWidth: 1,
      borderColor: theme.line,
      backgroundColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    pillDone: {
      backgroundColor: theme["tint-green"],
      borderColor: theme["tint-green"],
    },
    pillText: { fontSize: fontSizes.small, fontWeight: "600", color: theme.muted },
    pillTextDone: { color: theme["on-tint-green"] },
    card: { borderRadius: radii.card, backgroundColor: theme.surface, overflow: "hidden" },
    emptyCard: {
      borderRadius: radii.card,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      padding: 16,
      gap: 6,
    },
    emptyTitle: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.lead,
      fontWeight: "600",
      color: theme.ink,
    },
    emptyBody: { fontSize: fontSizes.small, lineHeight: 19, color: theme.muted },
    tlRow: {
      minHeight: 64,
      paddingHorizontal: 16,
      paddingVertical: 12,
      flexDirection: "row",
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.divider,
    },
    tlRowLast: { borderBottomWidth: 0 },
    tlDot: {
      width: 10,
      height: 10,
      borderRadius: radii.tag,
      backgroundColor: theme.jade,
      marginTop: 6,
    },
    tlTitle: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
    tlMeta: { fontSize: fontSizes.small, color: theme.muted, lineHeight: 18 },
    docRow: {
      minHeight: 64,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.divider,
    },
    docTitle: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
    docMeta: { marginTop: 2, fontSize: fontSizes.small, color: theme.muted, lineHeight: 18 },
    linkCard: {
      minHeight: 44,
      borderRadius: radii.card,
      backgroundColor: theme.surface,
      padding: 16,
      gap: 4,
    },
    footer: {
      paddingHorizontal: screenX,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: theme.line,
      backgroundColor: theme.paper,
      gap: 10,
    },
  });
}
