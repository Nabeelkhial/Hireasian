import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import {
  analyzeCareerPotential,
  fetchCareerPotential,
  kindLabel,
  listPlans,
  readinessLabel,
  userFacingCpiError,
  type CpiAnalysis,
  type CpiPlan,
} from "@/lib/career/potential";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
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

export default function CareerPotentialOverviewScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [data, setData] = useState<CpiAnalysis | null>(null);
  const [plans, setPlans] = useState<CpiPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      setError("Sign in to view Career Potential.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [analysis, planList] = await Promise.all([
        fetchCareerPotential(),
        listPlans().catch(() => []),
      ]);
      setData(analysis);
      setPlans(planList);
    } catch (e) {
      setError(userFacingCpiError(e));
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = async () => {
    setBusy(true);
    setError(null);
    try {
      const analysis = await analyzeCareerPotential();
      setData(analysis);
    } catch (e) {
      setError(userFacingCpiError(e));
    } finally {
      setBusy(false);
    }
  };

  const profile = data?.career_profile;
  const pathways = data?.pathways || [];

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
        <Text style={styles.headerTitle}>Career Potential</Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel="Building your career profile…">
          <ActivityIndicator color={colors.jade} />
          <Text style={styles.muted}>Building your career profile…</Text>
        </View>
      ) : null}

      {!loading && error && !data ? (
        <DataState
          kind="error"
          title="Couldn’t load Career Potential"
          body={error}
          actionLabel="Try again"
          onAction={() => void load()}
          secondaryLabel="Go back"
          onSecondary={() => router.back()}
        />
      ) : null}

      {!loading && data ? (
        <>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.lead}>
              Evidence-based pathways from your resume facts. Separate from job fit scores and the AI
              Career chat. Never a hiring or promotion prediction.
            </Text>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Text style={styles.sectionTitle}>Career overview</Text>
            <View style={styles.panel}>
              <Text style={styles.eyebrow}>CURRENT PROFILE</Text>
              {(profile?.current_occupations || []).length === 0 ? (
                <Text style={styles.muted}>
                  No clear occupation title match yet — pathways may still appear from skills.
                </Text>
              ) : (
                (profile?.current_occupations || []).map((o, i) => (
                  <Text key={`${o.name}-${i}`} style={styles.body}>
                    {o.name}
                  </Text>
                ))
              )}
              <Text style={styles.limit}>
                {profile?.seniority_evidence?.note ||
                  "A job title alone does not establish seniority."}
              </Text>
            </View>

            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Demonstrated capabilities</Text>
              {(profile?.demonstrated_skills || []).length === 0 ? (
                <Text style={styles.muted}>No demonstrated skill evidence yet.</Text>
              ) : (
                <Chips colors={colors} tint="green" items={(profile?.demonstrated_skills || []).slice(0, 12).map((s) => s.display_name)} />
              )}
            </View>

            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Claimed (not demonstrated)</Text>
              {(profile?.claimed_skills || []).length === 0 ? (
                <Text style={styles.muted}>None listed.</Text>
              ) : (
                <Chips colors={colors} tint="amber" items={(profile?.claimed_skills || []).slice(0, 10).map((s) => s.display_name)} />
              )}
            </View>

            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Transferable signals</Text>
              {(profile?.transferable_skills || []).length === 0 ? (
                <Text style={styles.muted}>No transferable inferences labelled.</Text>
              ) : (
                <Chips colors={colors} tint="blue" items={(profile?.transferable_skills || []).map((s) => s.display_name)} />
              )}
            </View>

            <Text style={styles.sectionTitle}>Career pathways</Text>
            <Text style={styles.muted}>
              Vertical, adjacent, and cross-domain ideas grounded in evidence — not keyword
              matching alone.
            </Text>
            {pathways.length === 0 ? (
              <View style={styles.bleed}>
                <DataState
                  kind="empty"
                  title="No pathways yet"
                  body="Add confirmed roles and skills on your resume, then refresh the analysis."
                  actionLabel="Open resume"
                  onAction={() => router.push("/resume")}
                />
              </View>
            ) : (
              pathways.map((p) => (
                <Pressable
                  key={p.pathway_id}
                  accessibilityRole="button"
                  accessibilityLabel={`Open pathway ${p.to_occupation_name}`}
                  onPress={() =>
                    router.push({
                      pathname: "/career-potential/pathway/[id]",
                      params: { id: p.pathway_id },
                    })
                  }
                  style={styles.panel}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.eyebrow}>{kindLabel(p.kind).toUpperCase()}</Text>
                    <Text style={styles.chevron}>›</Text>
                  </View>
                  <Text style={styles.panelTitle}>{p.to_occupation_name}</Text>
                  <Text style={styles.muted}>{readinessLabel(p.readiness?.state)}</Text>
                  {p.why_relevant ? <Text style={styles.body}>{p.why_relevant}</Text> : null}
                </Pressable>
              ))
            )}

            <Text style={styles.sectionTitle}>Development plans</Text>
            {plans.length === 0 ? (
              <Text style={styles.muted}>
                No plans yet. Open a pathway and create a plan when you are ready.
              </Text>
            ) : (
              plans.map((pl) => (
                <Pressable
                  key={pl.plan_id}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: "/career-potential/plan/[id]",
                      params: { id: pl.plan_id },
                    })
                  }
                  style={styles.panel}
                >
                  <Text style={styles.panelTitle}>{pl.title || pl.pathway_id}</Text>
                  <Text style={styles.muted}>
                    {pl.status} · {pl.horizon} horizon
                  </Text>
                </Pressable>
              ))
            )}

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/career-potential/history")}
              style={styles.linkBtn}
            >
              <Text style={styles.link}>Career analysis history</Text>
            </Pressable>

            <View style={{ height: 24 }} />
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            <Button
              label={busy ? "Refreshing…" : "Refresh analysis"}
              loading={busy}
              disabled={busy}
              onPress={() => void refresh()}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/(tabs)/career")}
              style={styles.linkBtn}
            >
              <Text style={styles.link}>Open AI Career chat</Text>
            </Pressable>
          </View>
        </>
      ) : null}
    </View>
  );
}

/** Skill evidence as tinted chips (green demonstrated, amber claimed, blue transferable). */
function Chips({ items, tint, colors }: { items: (string | undefined)[]; tint: "green" | "amber" | "blue"; colors: ThemeColors }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {items.filter(Boolean).map((name, i) => (
        <Text
          key={`${name}-${i}`}
          style={{
            fontSize: fontSizes.small,
            color: colors[`on-tint-${tint}`],
            backgroundColor: colors[`tint-${tint}`],
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: radii.tag,
            overflow: "hidden",
          }}
        >
          {name}
        </Text>
      ))}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: parseInt(space.screenX, 10),
    marginBottom: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.tag,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  chevron: { fontSize: fontSizes.heading, color: colors.muted, marginTop: -4 },
  backMark: { fontSize: fontSizes.headline, color: colors.ink, marginTop: -2 },
  headerTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.lead,
    fontWeight: "600",
    color: colors.ink,
  },
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingBottom: 160,
    gap: 12,
  },
  lead: { fontSize: fontSizes.body, color: colors.muted, lineHeight: 20 },
  sectionTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.lead,
    fontWeight: "600",
    color: colors.ink,
    marginTop: 8,
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: parseInt(space.card, 10),
    gap: 6,
    flexShrink: 0,
  },
  bleed: { marginHorizontal: -parseInt(space.screenX, 10) },
  panelTitle: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  eyebrow: { fontSize: fontSizes.label, fontWeight: "600", color: colors.jade, letterSpacing: 0.4 },
  body: { fontSize: fontSizes.body, color: colors.ink, lineHeight: 20 },
  muted: { fontSize: fontSizes.small, color: colors.muted, lineHeight: 18 },
  limit: { fontSize: fontSizes.label, color: colors.muted, lineHeight: 16 },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 12,
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: 8,
  },
  linkBtn: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  link: { fontSize: fontSizes.body, color: colors.jade, fontWeight: "500" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  stateTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: colors.ink, textAlign: "center" },
  error: { fontSize: fontSizes.small, color: colors.danger },
  scoreLine: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: fontSizes.headline - 4,
    fontWeight: "700",
    color: colors.ink,
  },
});
