import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { BrandLoader } from "@/components/brand/BrandLoader";
import { EnterUp } from "@/components/job/EnterUp";
import {
  DimensionList,
  QualityHero,
  RecommendationsList,
  SkillGroups,
  StudioPipeline,
} from "@/components/resume/IntelligenceSections";
import {
  analyzeResumeIntelligence,
  fetchResumeIntelligence,
  groupSkills,
  muteItem,
  prioritisedRecommendations,
  reviewResumeSkill,
  unmuteItem,
  userFacingRiError,
  type RiAnalysis,
} from "@/lib/resume/intelligence";
import { hapticSuccess } from "@/lib/haptics";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

export default function ResumeIntelligenceScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);

  const [analysis, setAnalysis] = useState<RiAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [reviewBusy, setReviewBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      setError("Sign in to view resume insights.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      // GET is idempotent and aligns to current facts (avoids stale snapshot).
      const data = await fetchResumeIntelligence();
      setAnalysis(data);
      setInfo(null);
    } catch (e) {
      setError(userFacingRiError(e));
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const runAnalyze = async () => {
    if (!accessToken || inFlight.current) return;
    inFlight.current = true;
    setAnalyzing(true);
    setError(null);
    setInfo(null);
    const previous = analysis;
    try {
      const data = await analyzeResumeIntelligence();
      setAnalysis(data);
      const prevScore = previous?.resume_quality?.score ?? null;
      const nextScore = data.resume_quality?.score ?? null;
      if (nextScore != null && nextScore >= 85 && (prevScore == null || prevScore < 85)) {
        hapticSuccess();
      }
      if (previous?.snapshot_id && previous.snapshot_id === data.snapshot_id) {
        setInfo("Your resume facts haven’t changed — showing the latest matching analysis.");
      } else {
        setInfo("Analysis updated from your current resume facts.");
      }
    } catch (e) {
      setError(userFacingRiError(e));
      // Keep previous analysis on failure — never wipe resume data.
      if (previous) setAnalysis(previous);
    } finally {
      setAnalyzing(false);
      inFlight.current = false;
    }
  };

  const onReview = async (skillId: string, decision: "confirm" | "reject") => {
    if (inFlight.current) return;
    setReviewBusy(skillId);
    setError(null);
    try {
      const data = await reviewResumeSkill(skillId, decision);
      setAnalysis(data);
      setInfo(decision === "confirm" ? "Skill confirmed." : "Skill rejected.");
    } catch (e) {
      setError(userFacingRiError(e));
    } finally {
      setReviewBusy(null);
    }
  };

  const onMute = async (skillId: string, mute: boolean) => {
    if (inFlight.current) return;
    setReviewBusy(skillId);
    setError(null);
    try {
      const data = mute ? await muteItem(skillId) : await unmuteItem(skillId);
      setAnalysis(data);
      setInfo(mute ? "Hidden from your review list. Your resume facts are unchanged." : "Showing it again.");
    } catch (e) {
      setError(userFacingRiError(e));
    } finally {
      setReviewBusy(null);
    }
  };

  const groups = groupSkills(analysis);
  const recs = prioritisedRecommendations(analysis);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={styles.backBtn}
        >
          <Text style={styles.backMark}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Intelligence Studio</Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <BrandLoader variant="screen" label="Reading resume facts…" />
      ) : null}

      {!loading && error && !analysis ? (
        <DataState
          kind="error"
          title="Couldn’t load resume insights"
          body={error}
          actionLabel="Try again"
          onAction={() => void load()}
          secondaryLabel="Review resume facts"
          onSecondary={() => router.push("/resume/review")}
        />
      ) : null}

      {!loading && analysis ? (
        <>
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
          >
            <EnterUp>
              <Text style={styles.lead}>
                Studio reads facts on your profile only. Scores measure document clarity — never a
                chance of getting hired.
              </Text>
              <StudioPipeline />
            </EnterUp>

            <EnterUp delayMs={40}>
              <QualityHero analysis={analysis} analyzing={analyzing} />
            </EnterUp>

            {error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
            {info ? <Text style={styles.info}>{info}</Text> : null}

            {(analysis.parser_limitations?.length ?? 0) > 0 ? (
              <View style={styles.limitBox}>
                <Text style={styles.sectionTitle}>Parser notes</Text>
                {analysis.parser_limitations!.map((l) => (
                  <Text key={l} style={styles.muted}>
                    {l.replace(/_/g, " ")}
                  </Text>
                ))}
              </View>
            ) : null}

            <EnterUp delayMs={80}>
              <Text style={styles.sectionTitle}>Quality breakdown</Text>
              <DimensionList dimensions={analysis.resume_quality?.dimensions ?? []} />
            </EnterUp>

            <EnterUp delayMs={120}>
              <Text style={styles.sectionTitle}>Suggested improvements</Text>
              <Text style={styles.muted}>
                Detected → why → proposal. Accept by editing facts — we never invent metrics.
              </Text>
              <RecommendationsList items={recs} />
            </EnterUp>

            <EnterUp delayMs={160}>
              <Text style={styles.sectionTitle}>Skill intelligence</Text>
              <Text style={styles.muted}>
                Confirm or reject inferred skills. Rejecting only removes a skill from this analysis — it never deletes facts from your resume. Mute hides an item without deciding.
              </Text>
              <SkillGroups
                groups={groups}
                busyId={reviewBusy}
                onConfirm={(id) => void onReview(id, "confirm")}
                onReject={(id) => void onReview(id, "reject")}
                onMute={(id) => void onMute(id, true)}
                onUnmute={(id) => void onMute(id, false)}
              />
            </EnterUp>

            <View style={{ height: 8 }} />
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            <Button
              label={analyzing ? "Analysing…" : "Refresh analysis"}
              loading={analyzing}
              disabled={analyzing || Boolean(reviewBusy)}
              onPress={() => void runAnalyze()}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/resume/review")}
              style={styles.secondary}
            >
              <Text style={styles.secondaryText}>Edit resume facts</Text>
            </Pressable>
          </View>
        </>
      ) : null}

      {!loading && !error && !analysis ? (
        <DataState
          kind="empty"
          title="No insights yet"
          body="Confirm resume facts first, then run analysis. We only score what’s on your profile."
          actionLabel="Review resume facts"
          onAction={() => router.push("/resume/review")}
          secondaryLabel="Run analysis"
          onSecondary={() => void runAnalyze()}
        />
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
    // Keep last cards clear of the sticky footer (primary + secondary + padding).
    paddingBottom: 160,
    gap: 12,
  },
  lead: { fontSize: fontSizes.body, lineHeight: 21, color: colors.muted },
  sectionTitle: {
    marginTop: 8,
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.heading,
    color: colors.ink,
  },
  muted: { fontSize: fontSizes.small, lineHeight: 19, color: colors.muted },
  error: { fontSize: fontSizes.small, lineHeight: 19, color: colors.danger },
  info: { fontSize: fontSizes.small, lineHeight: 19, color: colors.jade },
  limitBox: {
    padding: 12,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    gap: 4,
  },
  footer: {
    paddingHorizontal: parseInt(space.screenX, 10),
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 16,
  },
  secondary: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  secondaryText: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 24,
  },
  stateTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: colors.ink, textAlign: "center" },
  link: { fontSize: fontSizes.body, fontWeight: "600", color: colors.jade, marginTop: 8 },
});
