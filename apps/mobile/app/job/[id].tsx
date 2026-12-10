import { JobDetailSkeleton } from "@/components/ui/Skeleton";
import { userFacingApiError } from "@/lib/apiErrors";
import Svg, { Path } from "react-native-svg";
import { easeOutStrong } from "@/lib/motion/easing";
import { EnterUp } from "@/components/job/EnterUp";
import { JobListRow } from "@/components/list/JobListRow";
import { FitBars } from "@/components/job/FitBars";
import { MorphIcon } from "@/components/motion/MorphIcon";
import { PressScale } from "@/components/motion/PressScale";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { Glance, type GlanceRow } from "@/components/ui/Glance";
import { DataState } from "@/components/ui/DataState";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import {
  humanEnum,
  joinMeta,
  locationLabel,
  postedAge,
  salaryLabel,
  workplaceLabel,
} from "@/lib/jobs/format";
import type { FitFactor } from "@/lib/jobs/fitPreview";
import { buildMatchPillars, resumeAnalysisFocusParams } from "@/lib/jobs/matchPillars";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

// Expanding button: the footer row re-flows on a spring when Save expands to "Saved".
const footerLayout = LinearTransition.duration(220).easing(easeOutStrong);

// Internal source names ("Seed") aren't for candidates; real ATS names read as "via Greenhouse".
const viaLabel = (src: string | null | undefined) =>
  src && src.toLowerCase() !== "seed" ? `via ${src}` : null;
const postedLabel = (iso: string | null | undefined) => {
  const age = postedAge(iso);
  return age ? (age === "Today" ? "Posted today" : `Posted ${age} ago`) : null;
};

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
  salary_period?: string | null;
  department?: string | null;
  published_at?: string | null;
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

function BookmarkIcon({ color, filled }: { color: string; filled: boolean }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path d="M6.5 3.5h11v17.5L12 17l-5.5 4z" fill={filled ? color : "none"} stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
    </Svg>
  );
}

export default function JobDetailScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [job, setJob] = useState<JobDetail | null>(null);
  const [match, setMatch] = useState<MatchExplain | null>(null);
  const [matchStatus, setMatchStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  // Similar roles, already filtered server-side to ones open to this candidate's work country.
  const [similar, setSimilar] = useState<{ id: string; title: string; company_name: string; location?: string | null }[]>([]);
  useEffect(() => {
    if (!id) return;
    let live = true;
    apiGet<{ data: typeof similar }>(`/api/v1/jobs/${id}/related?limit=3`)
      .then((b) => live && setSimilar(b.data))
      .catch(() => live && setSimilar([])); // optional section: the Discover link below still works
    return () => {
      live = false;
    };
  }, [id]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const accessToken = useSessionStore((s) => s.accessToken);
  const canPrepare = useSessionStore((s) => s.candidate?.can_prepare);
  const resumeReady = useSessionStore((s) => s.candidate?.resume_ready);
  const freeLaunch = useSessionStore((s) => s.candidate?.free_launch);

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
      setError(userFacingApiError(e, "Couldn't load this job. Try again."));
      setStatus("error");
    }
  }, [id, loadMatch, router]);

  useEffect(() => {
    void load();
  }, [load]);

  // Never invent factors or skills: only what the match payload / job record returned.
  const factors = useMemo((): FitFactor[] => {
    if (match?.dimensions?.length) {
      // Hide dimensions the match couldn't score instead of printing "Insufficient data".
    return match.dimensions.filter((d) => d.available && d.score != null).slice(0, 6).map((d) => {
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

  // "At a glance" (Handshake pattern): only rows the posting actually has.
  const glance = useMemo((): GlanceRow[] => {
    if (!job) return [];
    const where = joinMeta(workplaceLabel(job), locationLabel(job));
    const type = joinMeta(humanEnum(job.employment_type), humanEnum(job.seniority));
    return [
      { icon: "💰", text: salaryLabel(job) },
      { icon: "📍", text: where },
      { icon: "💼", text: type },
      { icon: "🏢", text: job.department },
    ];
  }, [job]);

  const applyChannelLabel = useMemo(() => {
    if (!job) return null;
    const hint = job.application_channel_hint;
    if (hint === "hireasian_inplatform_possible") {
      return "Apply on OpenJobClaw — nothing is sent without your OK";
    }
    if (hint === "external_assisted_or_blocked") {
      return "Applies on the company site — we help you fill it in";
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
      Alert.alert("Couldn’t save", userFacingApiError(e, "Try again"));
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
        <JobDetailSkeleton />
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
                    {joinMeta(
                      viaLabel(job.source_attribution || job.source),
                      postedLabel(job.published_at),
                    )}
                  </Text>
                </View>
              </View>
              <Text style={styles.title}>{job.title}</Text>
              <View style={styles.glance}>
                <Glance rows={glance} />
              </View>
            </EnterUp>

            <EnterUp delayMs={80} style={styles.fitCard}>
              <View style={styles.fitHead}>
                <View style={styles.fitScoreRow}>
                  {typeof displayScore === "number" ? (
                    <ScoreRing score={displayScore} caption="Fit" size={104} />
                  ) : (
                    <View style={styles.noScore}>
                      <Text style={styles.noScoreText}>—</Text>
                    </View>
                  )}
                  <Text style={styles.fitDisclaimer}>
                    {typeof displayScore === "number"
                      ? "How closely your profile matches this role. Not your odds of being hired."
                      : "Add your resume to see how you match this role."}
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
              {/* Without a score the breakdown only repeats the glance rows (posted date, no salary). */}
              {typeof displayScore === "number" && factors.length > 0 ? <FitBars factors={factors} /> : null}
              {typeof displayScore === "number" && match?.salary_assessment ? (
                <Text style={styles.matchNote}>{match.salary_assessment}</Text>
              ) : null}
              {!accessToken ? (
                <Text style={styles.matchNote}>
                  Sign in to see how you match.
                </Text>
              ) : null}
            </EnterUp>

            <EnterUp delayMs={120} style={styles.section}>
              <Text style={styles.sectionLabel}>Resume for this job</Text>
              <Text style={styles.body}>
                See which of your skills this role wants, then tailor your resume to it.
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
                  {/* Glassdoor "Your qualifications": job skills ticked against your resume. */}
                  <View style={styles.pillar}>
                    <Text style={styles.pillarTitle}>
                      Your qualifications · {pillars.matched.length} of{" "}
                      {pillars.matched.length + pillars.missing.length}
                    </Text>
                    {pillars.matched.map((name) => (
                      <View key={`m-${name}`} style={styles.checkRow}>
                        <Text style={[styles.checkMark, { color: colors.jade }]}>✓</Text>
                        <Text style={styles.checkText}>{name}</Text>
                      </View>
                    ))}
                    {pillars.missing.map((name) => (
                      <Pressable
                        key={`x-${name}`}
                        accessibilityRole="button"
                        accessibilityLabel={`${name}: not found on your resume. Review it`}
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
                        style={[styles.checkRow, { minHeight: 44 }]}
                      >
                        <Text style={[styles.checkMark, { color: colors.muted }]}>○</Text>
                        <Text style={[styles.checkText, { color: colors.muted }]}>{name}</Text>
                        <Text style={styles.checkReview}>Review ›</Text>
                      </Pressable>
                    ))}
                    {pillars.missing.length ? (
                      <Text style={styles.matchNote}>
                        ○ = not found on your resume — that doesn’t mean you lack it.
                      </Text>
                    ) : null}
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
                  "No description on this posting — the original listing has the full details."}
              </Text>
              {job.eligible_countries?.length ? (
                <Text style={[styles.body, { marginTop: 8, fontSize: fontSizes.small, color: colors.muted }]}>
                  Remote eligibility: {job.eligible_countries.join(", ")}
                </Text>
              ) : null}
              {job.location_confidence != null ? (
                <Text style={[styles.body, { marginTop: 4, fontSize: fontSizes.label, color: colors.muted }]}>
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
              {similar.map((j, i) => (
                <JobListRow
                  key={j.id}
                  title={j.title}
                  companyName={j.company_name}
                  subtitle={joinMeta(j.company_name, j.location)}
                  isLast={i === similar.length - 1}
                  onPress={() => router.push({ pathname: "/job/[id]", params: { id: j.id } })}
                />
              ))}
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
              <Animated.View layout={reduceMotion ? undefined : footerLayout} style={saved ? styles.saveSlotOn : styles.saveSlot}>
              <PressScale
                accessibilityRole="button"
                accessibilityLabel={saved ? "Remove from saved" : "Save job"}
                accessibilityState={{ selected: saved, disabled: saving }}
                disabled={saving}
                onPress={() => void toggleSave()}
                style={[styles.footerBtn, styles.saveBtn, saved && styles.footerBtnOn]}
              >
                <MorphIcon
                  on={saved}
                  offIcon={<BookmarkIcon color={colors.ink} filled={false} />}
                  onIcon={<BookmarkIcon color={colors.surface} filled />}
                />
                {saved ? (
                  <Animated.Text
                    entering={FadeIn.duration(160)}
                    exiting={FadeOut.duration(100)}
                    numberOfLines={1}
                    style={[styles.footerBtnText, styles.footerBtnTextOn]}
                  >
                    Saved
                  </Animated.Text>
                ) : null}
              </PressScale>
              </Animated.View>
            <PressScale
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
              pressableStyle={styles.grow}
              style={styles.applyBtn}
            >
              <Text style={styles.applyText}>
                {!accessToken
                  ? "Sign in to prepare"
                  : !resumeReady
                    ? "Add resume to prepare"
                    : !canPrepare
                      ? freeLaunch
                        ? "Daily limit reached"
                        : "Subscribe to prepare"
                      : "Prepare application"}
              </Text>
            </PressScale>
            </View>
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
    borderRadius: radii.tag,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnSaved: { backgroundColor: colors.ink, borderColor: colors.ink },
  iconChevron: { fontSize: fontSizes.headline, color: colors.ink, marginTop: -2 },
  saveMark: { fontSize: fontSizes.heading, color: colors.ink },
  saveMarkOn: { color: colors.surface },
  shareMark: { fontSize: fontSizes.lead, color: colors.ink, fontWeight: "700" },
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
    borderRadius: radii.button,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { color: colors.surface, fontWeight: "700", fontSize: fontSizes.heading },
  companyName: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  companyMeta: { fontSize: fontSizes.label, color: colors.muted, marginTop: 2 },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.headline,
    lineHeight: 34,
    letterSpacing: -0.6,
    fontWeight: "600",
    color: colors.ink,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.tag,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipText: { fontSize: fontSizes.small, color: colors.ink },
  analyzeBtn: {
    minHeight: 44,
    borderRadius: radii.button,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  analyzeBtnText: { color: colors.surface, fontSize: fontSizes.body, fontWeight: "600" },
  fitCard: {
    padding: 20,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    gap: 16,
    flexShrink: 0,
  },
  matchEyebrow: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.muted,
  },
  matchNote: { fontSize: fontSizes.small, lineHeight: 19, color: colors.muted },
  matchLimit: { fontSize: fontSizes.label, lineHeight: 18, color: colors.muted },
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
    fontSize: fontSizes.display,
    fontWeight: "700",
    color: colors.jade,
    letterSpacing: -1,
    fontVariant: ["tabular-nums"],
  },
  fitDenom: {
    fontSize: fontSizes.heading,
    color: colors.muted,
    fontWeight: "400",
  },
  fitDisclaimer: {
    flex: 1,
    fontSize: fontSizes.label,
    lineHeight: 18,
    color: colors.muted,
  },
  sectionLabel: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.muted,
  },
  skills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  skillChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.tag,
  },
  body: {
    fontSize: fontSizes.body,
    lineHeight: 24,
    color: colors.ink,
  },
  glance: { gap: 10, marginTop: 4 },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  checkMark: { fontSize: fontSizes.lead, fontWeight: "700", width: 18, textAlign: "center" },
  checkText: { fontSize: fontSizes.body, color: colors.ink, flex: 1 },
  checkReview: { fontSize: fontSizes.small, fontWeight: "600", color: colors.jade },
  footer: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    gap: 8,
    backgroundColor: colors.paper,
  },
  footerRow: { flexDirection: "row", gap: 10, alignItems: "stretch" },
  footerBtn: {
    flex: 1,
    minHeight: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  saveBtn: { flexDirection: "row", gap: 6 },
  grow: { flex: 1 },
  saveSlot: { width: 56 },
  saveSlotOn: { width: 112 },
  footerBtnOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  footerBtnText: { fontWeight: "600", fontSize: fontSizes.body, color: colors.ink },
  footerBtnTextOn: { color: colors.surface },
  pillar: {
    gap: 8,
    padding: 16,
    borderRadius: radii.button,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    flexShrink: 0,
  },
  pillarTitle: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  skillText: { fontSize: fontSizes.small, fontWeight: "500" },
  logRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  logLabel: { fontSize: fontSizes.body, color: colors.ink, flexShrink: 0 },
  logNote: { fontSize: fontSizes.small, color: colors.muted, flex: 1, textAlign: "right" },
  noScore: { minHeight: 44, justifyContent: "center" },
  noScoreText: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: fontSizes.heading, color: colors.muted },
  inlineError: {
    gap: 8,
    padding: 12,
    borderRadius: radii.button,
    backgroundColor: colors["tint-amber"],
    alignItems: "flex-start",
  },
  inlineErrorText: { fontSize: fontSizes.small, lineHeight: 19, color: colors["on-tint-amber"] },
  passBtn: {
    flex: 1,
    height: 56,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  passText: { fontWeight: "600", fontSize: fontSizes.body, color: colors.ink },
  applyBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  applyText: { fontWeight: "600", fontSize: fontSizes.body, color: colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, padding: 24 },
  stateTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.heading,
    fontWeight: "600",
    color: colors.ink,
  },
  stateBody: { fontSize: fontSizes.body, color: colors.muted, textAlign: "center" },
  retry: {
    marginTop: 4,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radii.button,
    backgroundColor: colors.ink,
    justifyContent: "center",
  },
  retryText: { color: colors.surface, fontWeight: "600" },
});
