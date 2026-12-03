import { BrandLoader } from "@/components/brand/BrandLoader";
import { EnterUp } from "@/components/job/EnterUp";
import { PressScale } from "@/components/motion/PressScale";
import { DataState } from "@/components/ui/DataState";
import { MatchPill } from "@/components/ui/MatchPill";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { apiGet } from "@/lib/api";
import { useSessionStore } from "@/stores/session";
import { colors, fontSize, radius, space } from "@hireasian/tokens";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type RecJob = {
  id: string;
  title: string;
  company_name: string;
  reason?: string;
  match_score?: number;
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
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const candidate = useSessionStore((s) => s.candidate);

  const [me, setMe] = useState<MeLite | null>(null);
  const [recs, setRecs] = useState<RecJob[]>([]);
  const [riScore, setRiScore] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      setMe(null);
      setRecs([]);
      setRiScore(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [meBody, recBody] = await Promise.all([
        apiGet<MeLite>("/api/v1/auth/me"),
        apiGet<{ data: RecJob[] }>("/api/v1/recommendations?mode=best&limit=3").catch(
          () => ({ data: [] as RecJob[] }),
        ),
      ]);
      setMe(meBody);
      setRecs(recBody.data ?? []);
      try {
        const ri = await apiGet<{
          data?: { resume_quality?: { score?: number | null } };
          resume_quality?: { score?: number | null };
        }>("/api/v1/resume/intelligence");
        const q = ri.data?.resume_quality ?? ri.resume_quality;
        setRiScore(typeof q?.score === "number" ? q.score : null);
      } catch {
        setRiScore(null);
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
  const nextAction = !accessToken
    ? {
        title: "Start your profile",
        body: "A few preferences unlock Discover. Ranking never uses name, photo, or nationality.",
        cta: "Continue",
        href: "/welcome" as const,
      }
    : !resumeReady
      ? {
          title: "Add a resume",
          body: "Resume Intelligence needs facts from your master resume before match explanations deepen.",
          cta: "Open resume",
          href: "/resume" as const,
        }
      : {
          title: "Review today’s matches",
          body: "Swipe with intent — Pass and Interested never submit an application.",
          cta: "Open Discover",
          href: "/(tabs)/discover" as const,
        };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Text style={styles.brand} accessibilityRole="header">
          HireAsian
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          onPress={() => router.push("/notifications")}
          style={styles.iconBtn}
        >
          <Text style={styles.iconBtnText}>◎</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <EnterUp>
          <Text style={styles.greeting}>Today, {first}</Text>
          <Text style={styles.lead}>
            One clear next step — then jobs that fit your profile, with reasons you can trust.
          </Text>
        </EnterUp>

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
            <PressScale
              accessibilityRole="button"
              accessibilityLabel={nextAction.cta}
              onPress={() => router.push(nextAction.href)}
              style={styles.nextCard}
            >
              <Text style={styles.nextEyebrow}>Next</Text>
              <Text style={styles.nextTitle}>{nextAction.title}</Text>
              <Text style={styles.nextBody}>{nextAction.body}</Text>
              <Text style={styles.nextCta}>{nextAction.cta} →</Text>
            </PressScale>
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
                    : "Open studio to review detected facts and suggestions"}
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </PressScale>
          </EnterUp>
        ) : null}

        {accessToken ? (
          <EnterUp delayMs={100}>
            <Text style={styles.sectionLabel}>Applications today</Text>
            <Text style={styles.sectionMeta}>
              {me?.applications_count_day ?? candidate?.applications_count_day ?? 0}
              {me?.applications_daily_cap || candidate?.applications_daily_cap
                ? ` / ${me?.applications_daily_cap ?? candidate?.applications_daily_cap} prep cap`
                : ""}
              {" · "}
              {(me?.plan || candidate?.plan || "free").toLowerCase()}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/(tabs)/applications")}
            >
              <Text style={styles.link}>Open tracker</Text>
            </Pressable>
          </EnterUp>
        ) : null}

        {recs.length > 0 ? (
          <EnterUp delayMs={120}>
            <Text style={styles.sectionLabel}>Why these fit</Text>
            <Text style={styles.sectionMeta}>
              Explainable matches — never a probability of getting hired.
            </Text>
            <View style={styles.recList}>
              {recs.map((r) => (
                <PressScale
                  key={r.id}
                  accessibilityRole="button"
                  onPress={() => router.push(`/job/${r.id}`)}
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
                    {r.company_name}
                  </Text>
                  {r.reason ? (
                    <Text style={styles.recReason} numberOfLines={2}>
                      {r.reason}
                    </Text>
                  ) : null}
                </PressScale>
              ))}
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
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
    fontSize: 22,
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
  iconBtnText: { fontSize: 18, color: colors.muted },
  body: {
    paddingHorizontal: parseInt(space.screenX, 10),
    gap: 20,
  },
  greeting: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: parseInt(fontSize.headline, 10),
    fontWeight: "600",
    color: colors.ink,
    letterSpacing: -0.4,
  },
  lead: {
    marginTop: 8,
    fontFamily: "Inter_400Regular",
    fontSize: parseInt(fontSize.body, 10),
    lineHeight: 22,
    color: colors.muted,
    maxWidth: 340,
  },
  centerPad: { minHeight: 280, flex: 0, paddingVertical: 12 },
  errorBox: {
    padding: 16,
    borderRadius: parseInt(radius.card, 10),
    borderWidth: 1,
    borderColor: colors.line,
    gap: 8,
  },
  errorText: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: colors.ink,
  },
  retry: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: colors.jade,
    fontWeight: "600",
  },
  nextCard: {
    backgroundColor: colors.surface,
    borderRadius: parseInt(radius.card, 10),
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    gap: 8,
  },
  nextEyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.jade,
    fontWeight: "600",
  },
  nextTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 20,
    fontWeight: "600",
    color: colors.ink,
  },
  nextBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  nextCta: {
    marginTop: 4,
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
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
    fontSize: 16,
    fontWeight: "600",
    color: colors.ink,
  },
  riMeta: {
    marginTop: 4,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  chevron: { fontSize: 28, color: colors.muted, lineHeight: 32 },
  sectionLabel: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 16,
    fontWeight: "600",
    color: colors.ink,
  },
  sectionMeta: {
    marginTop: 4,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: colors.muted,
    lineHeight: 18,
  },
  link: {
    marginTop: 8,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    fontWeight: "600",
    color: colors.jade,
  },
  recList: { marginTop: 12, gap: 10 },
  recRow: {
    padding: 14,
    borderRadius: parseInt(radius.input, 10),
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
    fontSize: 15,
    fontWeight: "600",
    color: colors.ink,
  },
  recCompany: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: colors.muted,
  },
  recReason: {
    marginTop: 4,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
  },
  emptyHint: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: colors.muted,
    lineHeight: 20,
  },
});
