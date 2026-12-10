import { useLive, useLiveStore } from "@/lib/live/useLive";
import { OFFLINE_USER_MESSAGE, userFacingApiError } from "@/lib/apiErrors";
import { TodaySkeleton } from "@/components/ui/Skeleton";
import { EnterUp } from "@/components/job/EnterUp";
import { CountUp } from "@/components/motion/CountUp";
import { PressScale } from "@/components/motion/PressScale";
import { DataState } from "@/components/ui/DataState";
import { Card, DARK, Funnel, JADE_BRIGHT, Meter, ON_DARK, SectionHead, WeekBars } from "@/components/dashboard/Dashboard";
import { Icon } from "@/components/ui/Icon";
import { lastSevenDays } from "@/lib/today/week";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { apiGet } from "@/lib/api";
import { fetchResumeIntelligence, userFacingRiError, type RiAnalysis } from "@/lib/resume/intelligence";
import { deriveNextAction } from "@/lib/today/nextAction";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes } from "@/lib/theme/type";
import { joinMeta, postedAge } from "@/lib/jobs/format";

type RecJob = {
  id: string;
  title: string;
  company_name: string;
  reason?: string;
  match_score?: number;
  positive_signals?: string[];
  potential_concerns?: string[];
  meta?: string;
};

type RecApi = {
  job_id: string;
  title: string;
  company_name: string;
  reason?: string;
  fit_score?: number;
  location?: string | null;
  department?: string | null;
  published_at?: string | null;
  positive_signals?: string[];
  potential_concerns?: string[];
};

type AppLite = { id: string; status: string; created_at?: string | null };

const IN_PROGRESS = ["preparing", "queued", "submitting", "awaiting_approval", "approved", "ready"];
const NEEDS_YOU = ["needs_candidate_review", "requires_human", "submitted_unconfirmed"];

type MeLite = {
  first?: string;
  resume_ready?: boolean;
  resume_status?: string;
  applications_count_day?: number;
  applications_daily_cap?: number;
  plan?: string;
};

const monogram = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

function greeting(d = new Date()): string {
  const h = d.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const todayLabel = (d = new Date()) =>
  d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

/**
 * Candidate “Today” — one composition (Linear Ask / home lesson):
 * greeting → single next action → RI pulse → up to 3 explainable matches.
 * Not a widget dashboard.
 */
export default function TodayScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const candidate = useSessionStore((s) => s.candidate);

  const [me, setMe] = useState<MeLite | null>(null);
  const [recs, setRecs] = useState<RecJob[]>([]);
  const [ri, setRi] = useState<RiAnalysis | null>(null);
  const [riError, setRiError] = useState<string | null>(null);
  const [recsError, setRecsError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [apps, setApps] = useState<AppLite[] | null>(null);
  const [savedCount, setSavedCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unread = useLiveStore((st) => st.unread);
  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      setMe(null);
      setRecs([]);
      setRi(null);
      setRiError(null);
      setRecsError(false);
      return;
    }
    setLoading(true);
    setError(null);
    setRiError(null);
    setRecsError(false);
    try {
      const [meBody, recRes, riRes, appsRes, savedRes] = await Promise.allSettled([
        apiGet<MeLite>("/api/v1/auth/me"),
        apiGet<{ data: RecApi[] }>("/api/v1/recommendations?mode=best&limit=5"),
        fetchResumeIntelligence(),
        apiGet<{ data: AppLite[] }>("/api/v1/applications"),
        apiGet<{ data: unknown[] }>("/api/v1/saved"),
      ]);
      setApps(appsRes.status === "fulfilled" ? (appsRes.value.data ?? []) : null);
      setSavedCount(savedRes.status === "fulfilled" ? (savedRes.value.data ?? []).length : null);
      if (meBody.status === "rejected") throw meBody.reason;
      setMe(meBody.value);
      if (recRes.status === "fulfilled") {
        // API sends job_id / fit_score; the screen and next-action card read id / match_score.
        setRecs(
          (recRes.value.data ?? []).map((r) => ({
            id: r.job_id,
            title: r.title,
            company_name: r.company_name,
            // The generic "best overall" reason repeats on every row; only show specific ones.
            reason: r.reason === "Best overall match" ? undefined : r.reason,
            meta: joinMeta(r.company_name, r.location, postedAge(r.published_at)),
            match_score: r.fit_score,
            positive_signals: r.positive_signals,
            potential_concerns: r.potential_concerns,
          })),
        );
      } else {
        setRecs([]);
        setRecsError(true);
      }
      if (riRes.status === "fulfilled") {
        setRi(riRes.value);
      } else {
        setRi(null);
        setRiError(userFacingRiError(riRes.reason));
      }
    } catch (e) {
      setError(userFacingApiError(e, "Couldn't load Today. Try again."));
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  // Live: counts and the week chart move to new values in place (CountUp retargets).
  useLive("application.status_changed", () => void load());
  useLive("saved.changed", () => void load());

  const first = me?.first || candidate?.first || "there";
  const resumeReady = Boolean(me?.resume_ready ?? candidate?.resume_ready);
  const riScore = typeof ri?.resume_quality?.score === "number" ? ri.resume_quality.score : null;
  const riDims = (ri?.resume_quality?.dimensions ?? []).filter((d) => typeof d.score === "number" && d.max > 0).slice(0, 4);
  const nextAction = deriveNextAction({
    signedIn: Boolean(accessToken),
    resumeReady,
    resumeStatus: me?.resume_status ?? candidate?.resume_status,
    ri,
    topRec: recs[0] ? { id: recs[0].id, title: recs[0].title, company_name: recs[0].company_name, reason: recs[0].reason } : null,
  });
  const week = lastSevenDays((apps ?? []).map((a) => a.created_at));
  const applied = (apps ?? []).filter((a) => a.status === "applied").length;
  const inProgress = (apps ?? []).filter((a) => IN_PROGRESS.includes(a.status)).length;
  const needsYou = (apps ?? []).filter((a) => NEEDS_YOU.includes(a.status)).length;
  const prepUsed = me?.applications_count_day ?? candidate?.applications_count_day ?? 0;
  const prepCap = me?.applications_daily_cap ?? candidate?.applications_daily_cap ?? 0;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            onPress={() => router.push("/(tabs)/profile")}
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>{monogram(first)}</Text>
          </PressScale>
          <View>
            <Text style={styles.dateEyebrow}>{todayLabel()}</Text>
            <Text style={styles.greeting} accessibilityRole="header" numberOfLines={1}>
              {greeting()}, {first}
            </Text>
          </View>
        </View>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          onPress={() => router.push("/notifications")}
          style={styles.iconBtn}
        >
          <Icon name="bell" color={colors.ink} />
          {unread > 0 ? <View style={styles.bellBadge} /> : null}
        </PressScale>
      </View>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          // Pull to refresh keeps the content up; only a first load shows the skeleton.
          <RefreshControl refreshing={loading && Boolean(me)} onRefresh={() => void load()} tintColor={colors.jade} />
        }
      >
        {loading && !me ? <TodaySkeleton /> : null}

        {/* Nothing loaded: one error state, no empty hero. */}
        {error && !me ? (
          <DataState
            kind={error === OFFLINE_USER_MESSAGE ? "offline" : "error"}
            title={error === OFFLINE_USER_MESSAGE ? "You're offline" : "Couldn't load Today"}
            body={error}
            actionLabel="Retry"
            onAction={() => void load()}
          />
        ) : null}
        {/* Earlier data still on screen: keep it, say so. */}
        {error && me ? (
          <PressScale accessibilityRole="button" accessibilityLabel="Some data didn't load. Retry" onPress={() => void load()}>
            <Text style={styles.partialBar}>
              {error === OFFLINE_USER_MESSAGE ? "You're offline. Showing saved data." : "Some data didn't load"} · Retry
            </Text>
          </PressScale>
        ) : null}

        {(!loading && !error) || me ? (
          <>
            {/* Hero: this week's activity. Dark, one per screen. */}
            {accessToken ? (
              <EnterUp>
                <View style={styles.hero}>
                  <View style={styles.heroTop}>
                    <View>
                      <Text style={styles.heroEyebrow}>This week</Text>
                      <View style={styles.heroNumRow}>
                        <CountUp value={week.total} style={styles.heroNum} />
                        <Text style={styles.heroUnit}>{week.total === 1 ? "application" : "applications"}</Text>
                      </View>
                    </View>
                    {prepCap > 0 ? (
                      <View style={styles.capPill} accessibilityLabel={`${prepUsed} of ${prepCap} prepared today`}>
                        <Icon name="zap" size={14} color={JADE_BRIGHT} />
                        <Text style={styles.capText}>
                          {prepUsed}/{prepCap} today
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <WeekBars values={week.counts} labels={week.labels} onDark />
                  <View style={styles.heroStats}>
                    {[
                      { label: "Saved", value: savedCount ?? 0 },
                      { label: "In progress", value: inProgress },
                      { label: "Needs you", value: needsYou },
                    ].map((st, i) => (
                      <View key={st.label} style={[styles.heroStat, i > 0 && styles.heroStatDivider]}>
                        <CountUp value={st.value} style={[styles.heroStatNum, st.label === "Needs you" && st.value > 0 && { color: JADE_BRIGHT }]} />
                        <Text style={styles.heroStatLabel}>{st.label}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </EnterUp>
            ) : null}

            {/* Next best action */}
            <EnterUp delayMs={60}>
              <PressScale
                accessibilityRole="button"
                accessibilityLabel={`${nextAction.title}. ${nextAction.cta}`}
                onPress={() => router.push(nextAction.href)}
              >
                <Card style={styles.nextCard}>
                  <View style={styles.nextIcon}>
                    <Icon name="sparkles" color={colors.jade} size={22} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.nextEyebrow}>Next best step</Text>
                    <Text style={styles.nextTitle} numberOfLines={2}>
                      {nextAction.title}
                    </Text>
                    <Text style={styles.nextBody} numberOfLines={2}>
                      {nextAction.body}
                    </Text>
                  </View>
                  <Icon name="chevronRight" color={colors.muted} />
                </Card>
              </PressScale>
            </EnterUp>

            {/* Top matches: horizontal, the next card peeks so the scroll is obvious. */}
            {accessToken && recsError ? (
              <DataState kind="error" title="Couldn’t load your matches" body="Check your connection and try again." actionLabel="Retry" onAction={() => void load()} />
            ) : null}
            {recs.length > 0 ? (
              <EnterUp delayMs={100}>
                <SectionHead
                  title="Top matches"
                  right={
                    <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)/discover")} hitSlop={8}>
                      <Text style={styles.seeAll}>See all</Text>
                    </Pressable>
                  }
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={MATCH_W + 12}
                  decelerationRate="fast"
                  contentContainerStyle={styles.matchRow}
                  style={styles.bleed}
                >
                  {recs.map((r) => (
                    <PressScale
                      key={r.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${r.title} at ${r.company_name}${typeof r.match_score === "number" ? `, ${r.match_score} fit` : ""}`}
                      onPress={() => router.push(`/job/${r.id}`)}
                    >
                      <Card style={styles.matchCard}>
                        <View style={styles.matchTop}>
                          <View style={styles.logo}>
                            <Text style={styles.logoText}>{monogram(r.company_name)}</Text>
                          </View>
                          {typeof r.match_score === "number" ? (
                            <ScoreRing score={r.match_score} size={48} strokeWidth={4} caption="" />
                          ) : null}
                        </View>
                        <Text style={styles.matchTitle} numberOfLines={2}>
                          {r.title}
                        </Text>
                        <Text style={styles.matchMeta} numberOfLines={1}>
                          {r.meta || r.company_name}
                        </Text>
                        <View style={styles.signals}>
                          {(r.positive_signals ?? []).slice(0, 2).map((t) => (
                            <View key={t} style={styles.signal}>
                              <Icon name="check" size={12} color={colors.jade} strokeWidth={2.4} />
                              <Text style={styles.signalText} numberOfLines={1}>
                                {t}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </Card>
                    </PressScale>
                  ))}
                </ScrollView>
              </EnterUp>
            ) : null}

            {/* Pipeline */}
            {apps && apps.length > 0 ? (
              <EnterUp delayMs={140}>
                <Card>
                  <SectionHead
                    title="Pipeline"
                    right={
                      <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)/applications")} hitSlop={8}>
                        <Text style={styles.seeAll}>Tracker</Text>
                      </Pressable>
                    }
                  />
                  <Funnel
                    stages={[
                      { label: "Saved", value: savedCount ?? 0 },
                      { label: "In progress", value: inProgress },
                      { label: "Needs you", value: needsYou },
                      { label: "Applied", value: applied, hint: "Only counted after you confirm" },
                    ]}
                  />
                </Card>
              </EnterUp>
            ) : null}

            {/* Resume strength */}
            {accessToken && resumeReady && riScore != null ? (
              <EnterUp delayMs={180}>
                <PressScale
                  accessibilityRole="button"
                  accessibilityLabel={`Resume strength ${riScore} out of 100. Open details`}
                  onPress={() => router.push("/resume/intelligence")}
                >
                  <Card>
                    <SectionHead title="Resume strength" right={<Icon name="chevronRight" color={colors.muted} />} />
                    <View style={styles.resumeRow}>
                      <ScoreRing score={riScore} size={92} strokeWidth={8} caption="Quality" />
                      <View style={styles.meters}>
                        {riDims.map((d) => (
                          <Meter key={d.key} label={titleCase(d.key)} value={((d.score ?? 0) / d.max) * 100} />
                        ))}
                      </View>
                    </View>
                  </Card>
                </PressScale>
              </EnterUp>
            ) : null}

            {!accessToken ? (
              <Text style={styles.emptyHint}>Sign in to see personalized matches and resume insights.</Text>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const MATCH_W = 236;
const titleCase = (k: string) => k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, " ");

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.paper },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: parseInt(space.screenX, 10),
      minHeight: 52,
      marginBottom: 12,
    },
    headerLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
    avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors["tint-green"], alignItems: "center", justifyContent: "center" },
    avatarText: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 15, fontWeight: "600", color: colors["on-tint-green"] },
    dateEyebrow: { fontSize: 12, fontWeight: "600", color: colors.muted },
    greeting: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 22, fontWeight: "600", color: colors.ink },
    bellBadge: { position: "absolute", top: 10, right: 11, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.jade },
    iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
    body: { paddingHorizontal: parseInt(space.screenX, 10), gap: 22 },
    partialBar: {
      backgroundColor: colors.ink,
      color: colors.paper,
      borderRadius: 12,
      overflow: "hidden",
      paddingHorizontal: 14,
      paddingVertical: 10,
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
    },
    hero: { backgroundColor: DARK, borderRadius: 28, padding: 20, gap: 18 },
    heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    heroEyebrow: { fontSize: 13, fontWeight: "600", color: "rgba(255,255,255,0.6)" },
    heroNumRow: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 2 },
    heroNum: { fontFamily: "SpaceGrotesk_700Bold", fontSize: 44, lineHeight: 50, fontWeight: "700", color: ON_DARK, fontVariant: ["tabular-nums"] },
    heroUnit: { fontSize: 15, fontWeight: "500", color: "rgba(255,255,255,0.7)" },
    capPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, height: 28, borderRadius: 14, backgroundColor: "rgba(63,191,147,0.14)" },
    capText: { fontSize: 12, fontWeight: "700", color: JADE_BRIGHT, fontVariant: ["tabular-nums"] },
    heroStats: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(255,255,255,0.14)", paddingTop: 14 },
    heroStat: { flex: 1, alignItems: "center", gap: 2 },
    heroStatDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: "rgba(255,255,255,0.14)" },
    heroStatNum: { fontFamily: "SpaceGrotesk_700Bold", fontSize: 22, fontWeight: "700", color: ON_DARK, fontVariant: ["tabular-nums"] },
    heroStatLabel: { fontSize: 12, color: "rgba(255,255,255,0.6)" },
    nextCard: { flexDirection: "row", alignItems: "center", gap: 14 },
    nextIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors["tint-green"], alignItems: "center", justifyContent: "center" },
    nextEyebrow: { fontSize: 12, fontWeight: "700", color: colors.jade, textTransform: "uppercase", letterSpacing: 0.6 },
    nextTitle: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 16, lineHeight: 21, fontWeight: "600", color: colors.ink },
    nextBody: { fontSize: 13, lineHeight: 18, color: colors.muted },
    seeAll: { fontSize: 14, fontWeight: "600", color: colors.jade },
    bleed: { marginHorizontal: -parseInt(space.screenX, 10) },
    matchRow: { paddingHorizontal: parseInt(space.screenX, 10), gap: 12, paddingBottom: 8 },
    matchCard: { width: MATCH_W, gap: 8 },
    matchTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
    logo: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center" },
    logoText: { color: colors.surface, fontSize: 14, fontWeight: "700" },
    matchTitle: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 16, lineHeight: 21, fontWeight: "600", color: colors.ink, minHeight: 42 },
    matchMeta: { fontSize: 13, color: colors.muted },
    signals: { gap: 6, marginTop: 4 },
    signal: { flexDirection: "row", alignItems: "center", gap: 6 },
    signalText: { fontSize: 12, color: colors.ink, flex: 1 },
    resumeRow: { flexDirection: "row", alignItems: "center", gap: 18 },
    meters: { flex: 1, gap: 10 },
    emptyHint: { fontSize: fontSizes.body, color: colors.muted, lineHeight: 20 },
  });
