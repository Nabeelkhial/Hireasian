import { EnterUp } from "@/components/job/EnterUp";
import { FitBars } from "@/components/job/FitBars";
import { DataState } from "@/components/ui/DataState";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import type { FitFactor } from "@/lib/jobs/fitPreview";
import { buildMatchPillars, resumeAnalysisFocusParams } from "@/lib/jobs/matchPillars";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { fontSize, radius, space } from "@hireasian/tokens";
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

type JobDetail = {
  id: string;
  title: string;
  company_name: string;
  location: string | null;
  apply_url: string;
  source: string;
  fit_score: number | null;
  fit_factors?: FitFactor[] | null;
  description_text: string | null;
  workplace_type?: string | null;
  employment_type?: string | null;
  seniority?: string | null;
  skills?: string[] | null;
  salary_min?: number | null;
  salary_max?: number | null;
  salary_currency?: string | null;
  country_code?: string | null;
  city?: string | null;
  remote_scope?: string | null;
  status?: string | null;
  fetched_at?: string | null;
  last_verified_at?: string | null;
  source_attribution?: string | null;
  location_confidence?: number | null;
  location_provenance?: string | null;
  eligible_countries?: string[] | null;
  ownership?: string | null;
  application_channel_hint?: string | null;
};

type MatchDimension = {
  key: string;
  label: string;
  score: number | null;
  note: string;
  available: boolean;
};

type MatchExplain = {
  algorithm_version: string;
  overall_score: number | null;
  dimensions?: MatchDimension[];
  skills_matched?: string[];
  skills_missing?: string[];
  salary_assessment?: string;
  data_limitations?: string[];
  positive_signals?: string[];
  potential_concerns?: string[];
};

export default function JobDetailScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [job, setJob] = useState<JobDetail | null>(null);
  const [match, setMatch] = useState<MatchExplain | null>(null);
  const [matchStatus, setMatchStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const accessToken = useSessionStore((s) => s.accessToken);
  const canPrepare = useSessionStore((s) => s.candidate?.can_prepare);
  const resumeReady = useSessionStore((s) => s.candidate?.resume_ready);

  const loadMatch = useCallback(async () => {
    if (!id || !accessToken) {
      setMatch(null);
      setMatchStatus("idle");
      return;
    }
    setMatchStatus("loading");
    try {
      const m = await apiGet<{ data: MatchExplain }>(`/api/v1/jobs/${id}/match`);
      setMatch(m.data);
      setMatchStatus("ready");
    } catch {
      setMatch(null);
      setMatchStatus("error");
    }
  }, [accessToken, id]);

  const load = useCallback(async () => {
    if (!id) return;
    setStatus("loading");
    setError(null);
    setMatch(null);
    try {
      const body = await apiGet<{ data: JobDetail }>(`/api/v1/jobs/${id}`);
      setJob(body.data);
      setStatus("ready");
      void loadMatch();
    } catch (e) {
      if (e instanceof ApiError && (e.status === 410 || e.code === "job_closed")) {
        router.replace({
          pathname: "/job/closed",
          params: { title: "This role" },
        });
        return;
      }
      setError(e instanceof Error ? e.message : "Network error");
      setStatus("error");
    }
  }, [id, loadMatch, router]);

  useEffect(() => {
    void load();
  }, [load]);

  // Never invent factors or skills: only what the match payload / job record returned.
  const factors = useMemo((): FitFactor[] => {
    if (match?.dimensions?.length) {
      return match.dimensions.slice(0, 6).map((d) => {
        const pct = d.score == null || !d.available ? 0 : Math.round(d.score * 100);
        return {
          label: d.label,
          note: d.available ? d.note || `${pct}%` : d.note || "Insufficient data",
          pct,
          color: !d.available || d.score == null ? colors.line : pct >= 50 ? colors.jade : colors.danger,
        };
      });
    }
    if (job?.fit_factors?.length) return job.fit_factors;
    return [];
  }, [colors, job?.fit_factors, match?.dimensions]);
  const pillars = useMemo(() => buildMatchPillars(match), [match]);
  const postedSkills = useMemo(() => (job?.skills ?? []).slice(0, 12), [job?.skills]);

  const displayScore = match?.overall_score ?? job?.fit_score ?? null;

  const workplaceLabel = useMemo(() => {
    if (!job) return "Unknown";
    if (job.workplace_type === "remote") {
      if (job.remote_scope === "worldwide") return "Remote · Worldwide";
      if (job.remote_scope === "country_restricted") return "Remote · Limited countries";
      return "Remote";
    }
    if (job.workplace_type === "hybrid") return "Hybrid";
    if (job.workplace_type === "onsite") return "Onsite";
    return "Unknown";
  }, [job]);

  const salaryLabel = useMemo(() => {
    if (!job || (job.salary_min == null && job.salary_max == null)) {
      return "Not disclosed — does not count as a match";
    }
    const cur = job.salary_currency || "";
    if (job.salary_min != null && job.salary_max != null) {
      return `${cur} ${Math.round(job.salary_min)}–${Math.round(job.salary_max)}`.trim();
    }
    return `${cur} ${Math.round((job.salary_min ?? job.salary_max) as number)}`.trim();
  }, [job]);

  const applyChannelLabel = useMemo(() => {
    if (!job) return null;
    const hint = job.application_channel_hint;
    if (hint === "hireasian_inplatform_possible") {
      return "HireAsian apply — autonomous available only with your explicit consent";
    }
    if (hint === "external_assisted_or_blocked") {
      return "External ATS — assisted apply; autonomous not activated for this provider";
    }
    return "Assisted apply — you review before anything is sent";
  }, [job]);

  const toggleSave = async () => {
    if (!id || saving) return;
    setSaving(true);
    try {
      const next = !saved;
      await apiPost("/api/v1/swipes", {
        job_id: id,
        decision: next ? "interested" : "pass",
      });
      setSaved(next);
    } catch (e) {
      Alert.alert("Couldn’t save", e instanceof Error ? e.message : "Try again");
    } finally {
      setSaving(false);
    }
  };

  const initials = (job?.company_name ?? "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Discover"
          onPress={() => router.back()}
          style={styles.iconBtn}
        >
          <Text style={styles.iconChevron}>‹</Text>
        </Pressable>
        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Report job"
            onPress={() =>
              router.push({ pathname: "/job/report", params: { id: id || "" } })
            }
            style={styles.iconBtn}
          >
            <Text style={styles.shareMark}>⚑</Text>
          </Pressable>
        </View>
      </View>

      {status === "loading" ? (
        <View style={styles.center} accessibilityLabel="Loading job">
          <ActivityIndicator color={colors.jade} />
        </View>
      ) : null}

      {status === "error" ? (
        <DataState
          kind="error"
          title="Couldn’t load job"
          body={error || "Check your connection and try again."}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : null}

      {status === "ready" && job ? (
        <>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <EnterUp style={styles.section}>
              <View style={styles.companyRow}>
                <View style={styles.logo}>
                  <Text style={styles.logoText}>{initials || "?"}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.companyName}>{job.company_name}</Text>
                  <Text style={styles.companyMeta}>
                    Verified · {job.source_attribution || job.source}
                    {job.last_verified_at
                      ? ` · Checked ${new Date(job.last_verified_at).toLocaleDateString()}`
                      : ""}
                  </Text>
                </View>
              </View>
              <Text style={styles.title}>{job.title}</Text>
              <View style={styles.chips}>
                <View style={styles.chip}>
                  <Text style={styles.chipText}>
                    {job.location?.trim() || job.country_code || "Location unknown"}
                  </Text>
                </View>
                <View style={styles.chip}>
                  <Text style={styles.chipText}>{workplaceLabel}</Text>
                </View>
                {job.employment_type ? (
                  <View style={styles.chip}>
                    <Text style={styles.chipText}>{job.employment_type}</Text>
                  </View>
                ) : null}
                {job.seniority ? (
                  <View style={styles.chip}>
                    <Text style={styles.chipText}>{job.seniority}</Text>
                  </View>
                ) : null}
              </View>
            </EnterUp>

            <EnterUp delayMs={80} style={styles.fitCard}>
              <Text style={styles.matchEyebrow}>
                {match?.algorithm_version || "match-1.0"} · marketplace fit
              </Text>
              <View style={styles.fitHead}>
                <View style={styles.fitScoreRow}>
                  {typeof displayScore === "number" ? (
                    <ScoreRing score={displayScore} caption="Fit" size={104} />
                  ) : (
                    <View style={styles.noScore}>
                      <Text style={styles.noScoreText}>Not scored yet</Text>
                    </View>
                  )}
                  <Text style={styles.fitDisclaimer}>
                    Fit between your profile and this job. It is not a chance of getting hired, and
                    it is separate from the resume analysis below.
                  </Text>
                </View>
              </View>
              {matchStatus === "loading" ? (
                <Text style={styles.matchNote} accessibilityLiveRegion="polite">
                  Loading your match explanation…
                </Text>
              ) : null}
              {matchStatus === "error" ? (
                <View style={styles.inlineError} accessibilityRole="alert">
                  <Text style={styles.inlineErrorText}>
                    We couldn’t load your match explanation, so the breakdown below may be missing.
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Retry loading match explanation"
                    onPress={() => void loadMatch()}
                    style={styles.retry}
                  >
                    <Text style={styles.retryText}>Retry</Text>
                  </Pressable>
                </View>
              ) : null}
              {factors.length > 0 ? <FitBars factors={factors} /> : null}
              {match?.salary_assessment ? (
                <Text style={styles.matchNote}>{match.salary_assessment}</Text>
              ) : null}
              {(match?.data_limitations?.length ?? 0) > 0 ? (
                <Text style={styles.matchLimit}>
                  Data limits: {match!.data_limitations!.slice(0, 4).join(" · ")}
                </Text>
              ) : null}
              {!accessToken ? (
                <Text style={styles.matchNote}>
                  Sign in for a full match-1.0 explanation grounded in your resume.
                </Text>
              ) : null}
            </EnterUp>

            <EnterUp delayMs={120} style={styles.section}>
              <Text style={styles.sectionLabel}>Resume for this job</Text>
              <Text style={styles.body}>
                Job-specific resume intelligence (JSRI) and tailoring — separate from match-1.0 above.
                Not a hireability score.
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Analyse my resume for this job"
                onPress={() => {
                  if (!accessToken) {
                    router.push("/welcome");
                    return;
                  }
                  router.push({
                    pathname: "/job/resume-analysis/[id]",
                    params: { id: job.id },
                  });
                }}
                style={styles.analyzeBtn}
              >
                <Text style={styles.analyzeBtnText}>Analyse my resume for this job</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tailor my resume for this job"
                onPress={() => {
                  if (!accessToken) {
                    router.push("/welcome");
                    return;
                  }
                  router.push({
                    pathname: "/job/resume-tailor/[id]",
                    params: { id: job.id },
                  });
                }}
                style={[styles.analyzeBtn, { marginTop: 8, backgroundColor: colors.surface }]}
              >
                <Text style={[styles.analyzeBtnText, { color: colors.jade }]}>
                  Tailor my resume for this job
                </Text>
              </Pressable>
            </EnterUp>

            <EnterUp delayMs={160} style={styles.section}>
              <Text style={styles.sectionLabel}>Why it fits</Text>
              {pillars.hasData ? (
                <>
                  <View style={styles.pillar}>
                    <Text style={styles.pillarTitle}>Skills matched ({pillars.matched.length})</Text>
                    {pillars.matched.length ? (
                      <View style={styles.skills}>
                        {pillars.matched.map((name) => (
                          <View
                            key={name}
                            style={[styles.skillChip, { backgroundColor: colors["tint-green"] }]}
                          >
                            <Text style={[styles.skillText, { color: colors["on-tint-green"] }]}>
                              ✓ {name}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : (
                      <Text style={styles.matchNote}>No matched skills reported yet.</Text>
                    )}
                  </View>
                  <View style={styles.pillar}>
                    <Text style={styles.pillarTitle}>Skills to evidence ({pillars.missing.length})</Text>
                    {pillars.missing.length ? (
                      <>
                        <Text style={styles.matchNote}>
                          Not found on your resume — that doesn’t mean you lack them. Tap one to
                          review it.
                        </Text>
                        <View style={styles.skills}>
                          {pillars.missing.map((name) => (
                            <Pressable
                              key={name}
                              accessibilityRole="button"
                              accessibilityLabel={`Review ${name} in resume analysis`}
                              onPress={() => {
                                if (!accessToken) {
                                  router.push("/welcome");
                                  return;
                                }
                                router.push({
                                  pathname: "/job/resume-analysis/[id]",
                                  params: resumeAnalysisFocusParams(job.id, name),
                                });
                              }}
                              style={[styles.skillChip, styles.skillChipTap, { backgroundColor: colors["tint-red"] }]}
                            >
                              <Text style={[styles.skillText, { color: colors["on-tint-red"] }]}>
                                · {name} ›
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                      </>
                    ) : (
                      <Text style={styles.matchNote}>No missing skills reported.</Text>
                    )}
                  </View>
                  <View style={styles.pillar}>
                    <Text style={styles.pillarTitle}>Logistics</Text>
                    {pillars.logistics.length ? (
                      pillars.logistics.map((d) => (
                        <View key={d.key} style={styles.logRow}>
                          <Text style={styles.logLabel}>{d.label}</Text>
                          <Text style={styles.logNote}>
                            {d.available ? d.note || "Compatible" : d.note || "Not enough data"}
                          </Text>
                        </View>
                      ))
                    ) : (
                      <Text style={styles.matchNote}>No logistics detail reported.</Text>
                    )}
                  </View>
                </>
              ) : postedSkills.length ? (
                <>
                  <Text style={styles.matchNote}>
                    Skills listed on the posting. Sign in and add your resume to see how they compare.
                  </Text>
                  <View style={styles.skills}>
                    {postedSkills.map((name) => (
                      <View key={name} style={[styles.skillChip, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }]}>
                        <Text style={[styles.skillText, { color: colors.ink }]}>{name}</Text>
                      </View>
                    ))}
                  </View>
                </>
              ) : (
                <Text style={styles.matchNote}>
                  {matchStatus === "error"
                    ? "Skill breakdown unavailable until the match explanation loads."
                    : "No skill breakdown available for this job yet."}
                </Text>
              )}
            </EnterUp>

            <EnterUp delayMs={240} style={styles.section}>
              <Text style={styles.sectionLabel}>The role</Text>
              <Text style={styles.body}>
                {job.description_text?.trim() ||
                  "Full role description will appear here once ingestion stores the posting body."}
              </Text>
              <View style={styles.metaGrid}>
                <View style={styles.metaCard}>
                  <Text style={styles.metaLabel}>Salary</Text>
                  <Text style={styles.metaValue}>{salaryLabel}</Text>
                </View>
                <View style={styles.metaCard}>
                  <Text style={styles.metaLabel}>Source</Text>
                  <Text style={styles.metaValue}>
                    {job.source_attribution || job.source}
                  </Text>
                </View>
              </View>
              {job.eligible_countries?.length ? (
                <Text style={[styles.body, { marginTop: 8, fontSize: 13, color: colors.muted }]}>
                  Remote eligibility: {job.eligible_countries.join(", ")}
                </Text>
              ) : null}
              {job.location_confidence != null ? (
                <Text style={[styles.body, { marginTop: 4, fontSize: 12, color: colors.muted }]}>
                  Location confidence {job.location_confidence}/100
                  {job.location_provenance ? ` · ${job.location_provenance}` : ""}
                </Text>
              ) : null}
            </EnterUp>

            <EnterUp delayMs={260} style={styles.section}>
              <Text style={styles.sectionLabel}>How you can apply</Text>
              <Text style={styles.body}>{applyChannelLabel}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open autonomous apply settings"
                onPress={() => router.push("/autonomous-apply")}
                style={[styles.chip, { marginTop: 4 }]}
              >
                <Text style={styles.chipText}>Manage autonomous apply consent</Text>
              </Pressable>
            </EnterUp>

            <EnterUp delayMs={280} style={styles.section}>
              <Text style={styles.sectionLabel}>Similar opportunities</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({ pathname: "/(tabs)/discover" })
                }
                style={styles.chip}
              >
                <Text style={styles.chipText}>Browse related in Discover</Text>
              </Pressable>
            </EnterUp>
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            <View style={styles.footerRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={saved ? "Remove from saved" : "Save job"}
                accessibilityState={{ selected: saved, disabled: saving }}
                disabled={saving}
                onPress={() => void toggleSave()}
                style={[styles.footerBtn, saved && styles.footerBtnOn]}
              >
                <Text style={[styles.footerBtnText, saved && styles.footerBtnTextOn]}>
                  {saved ? "★ Saved" : "☆ Save"}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tailor resume for this job"
                onPress={() => {
                  if (!accessToken) {
                    router.push("/welcome");
                    return;
                  }
                  router.push({ pathname: "/job/resume-tailor/[id]", params: { id: job.id } });
                }}
                style={styles.footerBtn}
              >
                <Text style={styles.footerBtnText}>Tailor Resume</Text>
              </Pressable>
            </View>
            <Pressable
              testID="job-prepare-application"
              accessibilityRole="button"
              accessibilityLabel="Prepare application"
              onPress={() => {
                if (!accessToken) {
                  router.push("/welcome");
                  return;
                }
                if (!resumeReady) {
                  router.push("/resume");
                  return;
                }
                if (!canPrepare) {
                  router.push("/paywall");
                  return;
                }
                router.push({ pathname: "/apply/[id]", params: { id: job.id } });
              }}
              style={styles.applyBtn}
            >
              <Text style={styles.applyText}>
                {!accessToken
                  ? "Sign in to prepare"
                  : !resumeReady
                    ? "Add resume to prepare"
                    : !canPrepare
                      ? "Subscribe to prepare"
                      : "Prepare application"}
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
  headerActions: { flexDirection: "row", gap: 8 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnSaved: { backgroundColor: colors.ink, borderColor: colors.ink },
  iconChevron: { fontSize: 28, color: colors.ink, marginTop: -2 },
  saveMark: { fontSize: 18, color: colors.ink },
  saveMarkOn: { color: colors.surface },
  shareMark: { fontSize: 16, color: colors.ink, fontWeight: "700" },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 16,
    paddingBottom: 24,
    gap: 24,
  },
  section: { gap: 12, flexShrink: 0 },
  companyRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { color: colors.surface, fontWeight: "700", fontSize: 18 },
  companyName: { fontSize: 15, fontWeight: "600", color: colors.ink },
  companyMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: parseInt(fontSize.headline, 10),
    lineHeight: 34,
    letterSpacing: -0.6,
    fontWeight: "600",
    color: colors.ink,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipText: { fontSize: 13, color: colors.ink },
  analyzeBtn: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  analyzeBtnText: { color: colors.surface, fontSize: 15, fontWeight: "600" },
  fitCard: {
    padding: 20,
    borderRadius: parseInt(radius.card, 10),
    backgroundColor: colors.surface,
    gap: 16,
    flexShrink: 0,
  },
  matchEyebrow: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.muted,
  },
  matchNote: { fontSize: 13, lineHeight: 19, color: colors.muted },
  matchLimit: { fontSize: 12, lineHeight: 18, color: colors.muted },
  fitHead: {
    gap: 10,
  },
  fitScoreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  fitScore: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: 40,
    fontWeight: "700",
    color: colors.jade,
    letterSpacing: -1,
    fontVariant: ["tabular-nums"],
  },
  fitDenom: {
    fontSize: 18,
    color: colors.muted,
    fontWeight: "400",
  },
  fitDisclaimer: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.muted,
  },
  skills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  skillChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  body: {
    fontSize: parseInt(fontSize.body, 10),
    lineHeight: 24,
    color: colors.ink,
  },
  metaGrid: { flexDirection: "row", gap: 12 },
  metaCard: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  metaLabel: { fontSize: 12, color: colors.muted },
  metaValue: { fontSize: 14, fontWeight: "600", color: colors.ink, marginTop: 4 },
  footer: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    gap: 8,
    backgroundColor: colors.paper,
  },
  footerRow: { flexDirection: "row", gap: 8 },
  footerBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: parseInt(radius.button, 10),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  footerBtnOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  footerBtnText: { fontWeight: "600", fontSize: 15, color: colors.ink },
  footerBtnTextOn: { color: colors.surface },
  pillar: {
    gap: 8,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    flexShrink: 0,
  },
  pillarTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  skillText: { fontSize: 13, fontWeight: "500" },
  skillChipTap: { minHeight: 44, justifyContent: "center" },
  logRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  logLabel: { fontSize: 14, color: colors.ink, flexShrink: 0 },
  logNote: { fontSize: 13, color: colors.muted, flex: 1, textAlign: "right" },
  noScore: { minHeight: 44, justifyContent: "center" },
  noScoreText: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 18, color: colors.muted },
  inlineError: {
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors["tint-amber"],
    alignItems: "flex-start",
  },
  inlineErrorText: { fontSize: 13, lineHeight: 19, color: colors["on-tint-amber"] },
  passBtn: {
    flex: 1,
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  passText: { fontWeight: "600", fontSize: 15, color: colors.ink },
  applyBtn: {
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  applyText: { fontWeight: "600", fontSize: 15, color: colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, padding: 24 },
  stateTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 20,
    fontWeight: "600",
    color: colors.ink,
  },
  stateBody: { fontSize: 14, color: colors.muted, textAlign: "center" },
  retry: {
    marginTop: 4,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.ink,
    justifyContent: "center",
  },
  retryText: { color: colors.surface, fontWeight: "600" },
});
