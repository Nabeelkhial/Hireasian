import { BrandLoader } from "@/components/brand/BrandLoader";
import { EnterUp } from "@/components/job/EnterUp";
import { CountUp } from "@/components/motion/CountUp";
import { PressScale } from "@/components/motion/PressScale";
import { Spotlight } from "@/components/motion/Spotlight";
import { DataState } from "@/components/ui/DataState";
import { MatchPill } from "@/components/ui/MatchPill";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { apiGet } from "@/lib/api";
import { fetchResumeIntelligence, userFacingRiError, type RiAnalysis } from "@/lib/resume/intelligence";
import { deriveNextAction } from "@/lib/today/nextAction";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useFocusEffect, useRouter } from "expo-router";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";
import { joinMeta, postedAge } from "@/lib/jobs/format";
import { easeOutStrong } from "@/lib/motion/easing";
import { SymbolView } from "expo-symbols";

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

type MeLite = {
  first?: string;
  resume_ready?: boolean;
  resume_status?: string;
  applications_count_day?: number;
  applications_daily_cap?: number;
  plan?: string;
};

/**
 * Candidate “Today” — one composition (Linear Ask / home lesson):
 * greeting → single next action → RI pulse → up to 3 explainable matches.
 * Not a widget dashboard.
 */
export default function TodayScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [expanded, setExpanded] = useState<string | null>(null);
  // Expanding cards: the row's frame springs open; detail text fades in/out.
  const rowLayout = reduceMotion ? undefined : LinearTransition.duration(220).easing(easeOutStrong);
  const detailIn = reduceMotion ? undefined : FadeIn.duration(180);
  const detailOut = reduceMotion ? undefined : FadeOut.duration(120);
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const candidate = useSessionStore((s) => s.candidate);

  const [me, setMe] = useState<MeLite | null>(null);
  const [recs, setRecs] = useState<RecJob[]>([]);
  const [ri, setRi] = useState<RiAnalysis | null>(null);
  const [riError, setRiError] = useState<string | null>(null);
  const [recsError, setRecsError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      const [meBody, recRes, riRes] = await Promise.allSettled([
        apiGet<MeLite>("/api/v1/auth/me"),
        apiGet<{ data: RecApi[] }>("/api/v1/recommendations?mode=best&limit=3"),
        fetchResumeIntelligence(),
      ]);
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
      setError(e instanceof Error ? e.message : "Couldn’t load Today");
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const first = me?.first || candidate?.first || "there";
  const resumeReady = Boolean(me?.resume_ready ?? candidate?.resume_ready);
  const riScore = typeof ri?.resume_quality?.score === "number" ? ri.resume_quality.score : null;
  const nextAction = deriveNextAction({
    signedIn: Boolean(accessToken),
    resumeReady,
    ri,
    topRec: recs[0] ? { id: recs[0].id, title: recs[0].title, company_name: recs[0].company_name, reason: recs[0].reason } : null,
  });

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Text style={styles.greeting} accessibilityRole="header">
          Today, {first}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          onPress={() => router.push("/notifications")}
          style={styles.iconBtn}
        >
          <SymbolView name={{ ios: "bell", android: "notifications" }} tintColor={colors.ink} size={22} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <BrandLoader
            variant="screen"
            label="Personalizing Today…"
            style={styles.centerPad}
          />
        ) : null}

        {error ? (
          <DataState
            kind="error"
            title="Couldn’t load Today"
            body={error}
            actionLabel="Retry"
            onAction={() => void load()}
          />
        ) : null}

        {!loading ? (
          <EnterUp delayMs={40}>
            <Spotlight radius={radii.card}>
            <PressScale
              accessibilityRole="button"
              accessibilityLabel={nextAction.cta}
              onPress={() => router.push(nextAction.href)}
              style={styles.nextCard}
            >
              <View style={styles.nextRow}>
                <View style={styles.nextCopy}>
                  <Text style={styles.nextEyebrow}>Next</Text>
                  <Text style={styles.nextTitle}>{nextAction.title}</Text>
                  <Text style={styles.nextBody}>{nextAction.body}</Text>
                  <Text style={styles.nextCta}>{nextAction.cta} →</Text>
                </View>
                {nextAction.score != null ? (
                  <ScoreRing
                    score={nextAction.score}
                    size={72}
                    strokeWidth={6}
                    caption={nextAction.kind === "ri" ? "Quality" : "Resume"}
                  />
                ) : null}
              </View>
            </PressScale>
            </Spotlight>
          </EnterUp>
        ) : null}

        {accessToken && resumeReady ? (
          <EnterUp delayMs={80}>
            <PressScale
              accessibilityRole="button"
              onPress={() => router.push("/resume/intelligence")}
              style={styles.riRow}
            >
              {riScore != null ? (
                <ScoreRing
                  score={riScore}
                  size={72}
                  strokeWidth={6}
                  caption="Quality"
                />
              ) : null}
              <View style={{ flex: 1 }}>
                <Text style={styles.riLabel}>Resume Intelligence</Text>
                <Text style={styles.riMeta}>
                  {riScore != null
                    ? "Evidence-backed quality — not a hire chance"
                    : riError
                      ? "Couldn’t load insights — tap to open and retry"
                      : "Open studio to review detected facts and suggestions"}
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </PressScale>
          </EnterUp>
        ) : null}

        {/* Hide the counter until there is something to count — "0 · free" is noise. */}
        {accessToken && (me?.applications_count_day ?? candidate?.applications_count_day ?? 0) > 0 ? (
          <EnterUp delayMs={100}>
            <Text style={styles.sectionLabel}>Applications today</Text>
            <Text style={styles.sectionMeta}>
              <CountUp value={me?.applications_count_day ?? candidate?.applications_count_day ?? 0} />
              {me?.applications_daily_cap || candidate?.applications_daily_cap
                ? ` / ${me?.applications_daily_cap ?? candidate?.applications_daily_cap} prep cap`
                : ""}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/(tabs)/applications")}
            >
              <Text style={styles.link}>Open tracker</Text>
            </Pressable>
          </EnterUp>
        ) : null}

        {accessToken && recsError && !loading ? (
          <View style={styles.inlineError} accessibilityRole="alert">
            <Text style={styles.inlineErrorText}>
              We couldn’t load your matches right now.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading matches"
              onPress={() => void load()}
              style={styles.retryBtn}
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {recs.length > 0 ? (
          <EnterUp delayMs={120}>
            <Text style={styles.sectionLabel}>Picked for you</Text>
            <View style={styles.recList}>
              {recs.map((r) => {
                const open = expanded === r.id;
                return (
                  <Animated.View key={r.id} layout={rowLayout}>
                    <PressScale
                      accessibilityRole="button"
                      accessibilityState={{ expanded: open }}
                      accessibilityHint={open ? "Collapses the reasons" : "Shows why this job fits"}
                      onPress={() => setExpanded(open ? null : r.id)}
                      style={styles.recRow}
                    >
                      <View style={styles.recTop}>
                        <Text style={[styles.recTitle, { flex: 1 }]} numberOfLines={1}>
                          {r.title}
                        </Text>
                        {typeof r.match_score === "number" ? (
                          <MatchPill score={r.match_score} />
                        ) : null}
                      </View>
                      <Text style={styles.recCompany} numberOfLines={1}>
                        {r.meta || r.company_name}
                      </Text>
                      {r.reason ? (
                        <Text style={styles.recReason} numberOfLines={open ? undefined : 2}>
                          {r.reason}
                        </Text>
                      ) : null}
                      {open ? (
                        <Animated.View entering={detailIn} exiting={detailOut} style={styles.recMore}>
                          {(r.positive_signals ?? []).map((t) => (
                            <Text key={`+${t}`} style={styles.recPlus}>+ {t}</Text>
                          ))}
                          {(r.potential_concerns ?? []).map((t) => (
                            <Text key={`-${t}`} style={styles.recMinus}>– {t}</Text>
                          ))}
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => router.push(`/job/${r.id}`)}
                            hitSlop={8}
                          >
                            <Text style={styles.link}>Open job →</Text>
                          </Pressable>
                        </Animated.View>
                      ) : null}
                    </PressScale>
                  </Animated.View>
                );
              })}
            </View>
          </EnterUp>
        ) : null}

        {!accessToken && !loading ? (
          <Text style={styles.emptyHint}>
            Sign in to see personalized matches and resume insights.
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  nextRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  nextCopy: { flex: 1, gap: 4 },
  inlineError: {
    gap: 8,
    padding: 12,
    borderRadius: radii.button,
    backgroundColor: colors["tint-amber"],
    alignItems: "flex-start",
  },
  inlineErrorText: { fontSize: fontSizes.small, lineHeight: 19, color: colors["on-tint-amber"] },
  retryBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radii.button,
    backgroundColor: colors.ink,
    justifyContent: "center",
  },
  retryText: { color: colors.surface, fontWeight: "600" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: parseInt(space.screenX, 10),
    minHeight: 44,
    marginBottom: 8,
  },
  brand: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: fontSizes.heading,
    fontWeight: "700",
    color: colors.ink,
    letterSpacing: -0.4,
  },
  iconBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnText: { fontSize: fontSizes.heading, color: colors.muted },
  body: {
    paddingHorizontal: parseInt(space.screenX, 10),
    gap: 20,
  },
  greeting: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.headline,
    fontWeight: "600",
    color: colors.ink,
    letterSpacing: -0.4,
  },
  lead: {
    marginTop: 8,
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.body,
    lineHeight: 22,
    color: colors.muted,
    maxWidth: 340,
  },
  centerPad: { minHeight: 280, flex: 0, paddingVertical: 12 },
  errorBox: {
    padding: 16,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 8,
  },
  errorText: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.body,
    color: colors.ink,
  },
  retry: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.body,
    color: colors.jade,
    fontWeight: "600",
  },
  nextCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    gap: 8,
  },
  nextEyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.label,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.jade,
    fontWeight: "600",
  },
  nextTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.heading,
    fontWeight: "600",
    color: colors.ink,
  },
  nextBody: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.body,
    lineHeight: 20,
    color: colors.muted,
  },
  nextCta: {
    marginTop: 4,
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.body,
    fontWeight: "600",
    color: colors.jade,
  },
  riRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    gap: 12,
  },
  riLabel: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.lead,
    fontWeight: "600",
    color: colors.ink,
  },
  riMeta: {
    marginTop: 4,
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.small,
    lineHeight: 18,
    color: colors.muted,
  },
  chevron: { fontSize: fontSizes.headline, color: colors.muted, lineHeight: 36 },
  sectionLabel: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.lead,
    fontWeight: "600",
    color: colors.ink,
  },
  sectionMeta: {
    marginTop: 4,
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.small,
    color: colors.muted,
    lineHeight: 18,
  },
  link: {
    marginTop: 8,
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.body,
    fontWeight: "600",
    color: colors.jade,
  },
  recList: { marginTop: 12, gap: 10 },
  recRow: {
    padding: 14,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    gap: 4,
  },
  recTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  recTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.body,
    fontWeight: "600",
    color: colors.ink,
  },
  recCompany: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.small,
    color: colors.muted,
  },
  recMore: { marginTop: 6, gap: 4 },
  recPlus: { fontFamily: "Inter_400Regular", fontSize: fontSizes.small, lineHeight: 18, color: colors.jade },
  recMinus: { fontFamily: "Inter_400Regular", fontSize: fontSizes.small, lineHeight: 18, color: colors.muted },
  recReason: {
    marginTop: 4,
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.small,
    lineHeight: 18,
    color: colors.ink,
  },
  emptyHint: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.body,
    color: colors.muted,
    lineHeight: 20,
  },
});
