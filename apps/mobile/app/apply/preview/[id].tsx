import { EnterUp } from "@/components/job/EnterUp";
import { apiGet, apiPatch } from "@/lib/api";
import {
  associateApplicationResumeVersion,
  createJobResumeDraft,
  listJobResumeVersions,
  type JobResumeVersion,
} from "@/lib/jobs/resumeTailoring";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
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
import { fontSizes, radii } from "@/lib/theme/type";

type Package = {
  cover_letter?: string;
  resume_excerpt?: string;
  resume_headline?: string;
  suggestions?: { id: string; label: string; detail: string }[];
  answers?: { label: string; value: string; source: string }[];
  ai_parts?: string[];
  resume_version_id?: string;
  resume_source?: string;
  use_master?: boolean;
};

type Detail = {
  id: string;
  job_id: string;
  status: string;
  package: Package;
  resume_markdown?: string;
  job: { title: string; company_name: string; location: string | null };
};

export default function ApplicationPreviewScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Detail | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState(false);
  const [versions, setVersions] = useState<JobResumeVersion[]>([]);
  const [versionBusy, setVersionBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setStatus("loading");
    try {
      const res = await apiGet<{ data: Detail }>(`/api/v1/applications/${id}`);
      setData(res.data);
      try {
        const list = await listJobResumeVersions(res.data.job_id);
        setVersions(list);
      } catch {
        setVersions([]);
      }
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [id]);

  const selectVersion = async (versionId: string | null) => {
    if (!data) return;
    setVersionBusy(true);
    try {
      if (versionId === null) {
        await associateApplicationResumeVersion(data.id, { useMaster: true });
      } else {
        await associateApplicationResumeVersion(data.id, { resumeVersionId: versionId });
      }
      await load();
    } catch {
      // keep prior selection; user can retry
    } finally {
      setVersionBusy(false);
    }
  };

  const ensureDraft = async () => {
    if (!data) return;
    setVersionBusy(true);
    try {
      await createJobResumeDraft(data.job_id);
      router.push({ pathname: "/job/resume-tailor/[id]", params: { id: data.job_id } });
    } catch {
      // ignore
    } finally {
      setVersionBusy(false);
    }
  };

  useEffect(() => {
    void load();
  }, [load]);

  const continueToSubmit = async () => {
    if (!data) return;
    setBusy(true);
    try {
      await apiPatch(`/api/v1/applications/${data.id}`, { status: "approved" });
      router.replace({
        pathname: "/apply/assisted/[id]",
        params: { id: data.job_id, applicationId: data.id },
      });
    } catch {
      router.replace({
        pathname: "/apply/assisted/[id]",
        params: { id: data.job_id, applicationId: data.id },
      });
    } finally {
      setBusy(false);
    }
  };

  const pkg = data?.package || {};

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
        <Text style={styles.headerTitle}>Preview</Text>
        <View style={{ width: 44 }} />
      </View>

      {status === "loading" ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.jade} />
        </View>
      ) : null}

      {status === "error" ? (
        <View style={styles.center}>
          <Text style={styles.stateTitle}>Couldn’t load preview</Text>
          <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {status === "ready" && data ? (
        <>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <EnterUp>
              <Text style={styles.title}>
                Everything {data.job.company_name} will see
              </Text>
              <Text style={styles.sub}>
                Parts written by AI are marked. Nothing is sent until you submit it yourself.
              </Text>
            </EnterUp>

            <EnterUp delayMs={70} style={styles.section}>
              <Text style={styles.sectionLabel}>
                Resume ·{" "}
                {pkg.resume_source === "job_specific_version"
                  ? "Job-specific version"
                  : pkg.resume_headline || "Master resume"}
              </Text>
              <View style={styles.card}>
                <Text style={styles.excerpt}>
                  {data.resume_markdown?.slice(0, 600) ||
                    pkg.resume_excerpt ||
                    "Confirm your resume facts first."}
                </Text>
                <View style={styles.tags}>
                  <Text style={styles.tagGreen}>All claims on your profile</Text>
                  {pkg.resume_version_id ? (
                    <Text style={styles.tagAmber}>Job-specific version selected</Text>
                  ) : (
                    <Text style={styles.tagMuted}>Master resume</Text>
                  )}
                </View>
              </View>
              <View style={{ gap: 8 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Use master resume"
                  disabled={versionBusy}
                  onPress={() => void selectVersion(null)}
                  style={styles.secondaryBtn}
                >
                  <Text style={styles.secondaryText}>Use master resume</Text>
                </Pressable>
                {versions.map((v) => (
                  <Pressable
                    key={v.version_id}
                    accessibilityRole="button"
                    accessibilityLabel={`Use resume version ${v.label || v.status}`}
                    disabled={versionBusy}
                    onPress={() => void selectVersion(v.version_id)}
                    style={[
                      styles.secondaryBtn,
                      pkg.resume_version_id === v.version_id && {
                        borderColor: colors.jade,
                      },
                    ]}
                  >
                    <Text style={styles.secondaryText}>
                      {v.status === "approved" ? "Approved" : "Draft"} ·{" "}
                      {(v.label || "version").slice(0, 24)}
                      {pkg.resume_version_id === v.version_id ? " · selected" : ""}
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Tailor resume for this job"
                  disabled={versionBusy}
                  onPress={() => void ensureDraft()}
                  style={styles.secondaryBtn}
                >
                  <Text style={[styles.secondaryText, { color: colors.jade }]}>
                    Tailor resume for this job
                  </Text>
                </Pressable>
              </View>
            </EnterUp>

            {(pkg.answers || []).length ? (
              <EnterUp delayMs={120} style={styles.section}>
                <Text style={styles.sectionLabel}>Answers</Text>
                <View style={styles.listCard}>
                  {(pkg.answers || []).map((a, i) => (
                    <View
                      key={`${a.label}-${i}`}
                      style={[styles.answerRow, i === (pkg.answers!.length - 1) && styles.answerRowLast]}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.answerLabel}>{a.label}</Text>
                        <Text style={styles.answerValue}>{a.value}</Text>
                      </View>
                      <Text style={styles.tagMuted}>{a.source}</Text>
                    </View>
                  ))}
                </View>
              </EnterUp>
            ) : null}

            <EnterUp delayMs={160} style={styles.section}>
              <Text style={styles.sectionLabel}>Cover letter</Text>
              <View style={styles.card}>
                <Text style={styles.excerpt}>{pkg.cover_letter || "—"}</Text>
                <View style={styles.tags}>
                  <Text style={styles.tagAmber}>AI draft — edit before send if needed</Text>
                </View>
              </View>
            </EnterUp>
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({ pathname: "/apply/[id]", params: { id: data.job_id } })
              }
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryText}>Edit</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void continueToSubmit()}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryText}>
                {busy ? "Opening…" : "Submit on company site"}
              </Text>
            </Pressable>
          </View>
        </>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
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
    borderRadius: radii.tag,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  backMark: { fontSize: fontSizes.headline, color: colors.ink, marginTop: -2 },
  headerTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: colors.ink },
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingBottom: 24,
    gap: 24,
  },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.title,
    lineHeight: 28,
    color: colors.ink,
  },
  sub: { marginTop: 8, fontSize: fontSizes.body, lineHeight: 23, color: colors.muted },
  section: { gap: 12, flexShrink: 0 },
  sectionLabel: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    color: colors.muted,
  },
  card: {
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    padding: 20,
    gap: 12,
  },
  excerpt: { fontSize: fontSizes.body, lineHeight: 22, color: colors.ink },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tagAmber: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.tag,
    backgroundColor: colors["tint-amber"],
    color: colors["on-tint-amber"],
    overflow: "hidden",
  },
  tagGreen: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.tag,
    backgroundColor: colors["tint-green"],
    color: colors["on-tint-green"],
    overflow: "hidden",
  },
  tagMuted: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.tag,
    backgroundColor: colors.line,
    color: colors.muted,
    overflow: "hidden",
  },
  listCard: { borderRadius: radii.card, backgroundColor: colors.surface, overflow: "hidden" },
  answerRow: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  answerRowLast: { borderBottomWidth: 0 },
  answerLabel: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  answerValue: { fontSize: fontSizes.small, color: colors.muted, lineHeight: 18 },
  footer: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: "row",
    gap: 12,
  },
  secondaryBtn: {
    flex: 1,
    height: 56,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { fontWeight: "600", color: colors.ink, fontSize: fontSizes.lead },
  primaryBtn: {
    flex: 1,
    height: 56,
    borderRadius: radii.button,
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { fontWeight: "600", color: colors.surface, fontSize: fontSizes.lead },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  stateTitle: { fontSize: fontSizes.lead, color: colors.ink },
  retry: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: radii.button,
    backgroundColor: colors.ink,
    justifyContent: "center",
  },
  retryText: { color: colors.surface, fontWeight: "600" },
});
