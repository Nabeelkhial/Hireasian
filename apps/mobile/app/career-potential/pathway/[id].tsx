import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import {
  createPlan,
  fetchPathway,
  kindLabel,
  readinessLabel,
  userFacingCpiError,
  type CpiPathway,
} from "@/lib/career/potential";
import { useSessionStore } from "@/stores/session";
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

export default function PathwayDetailScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [pathway, setPathway] = useState<CpiPathway | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id || !accessToken) {
      setLoading(false);
      setError("Sign in to view this pathway.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setPathway(await fetchPathway(id));
    } catch (e) {
      setError(userFacingCpiError(e));
    } finally {
      setLoading(false);
    }
  }, [id, accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const onCreatePlan = async () => {
    if (!pathway || busy) return;
    setBusy(true);
    setError(null);
    try {
      const plan = await createPlan({
        pathway_id: pathway.pathway_id,
        title: `Plan: ${pathway.to_occupation_name || pathway.pathway_id}`,
        horizon: "medium",
      });
      setInfo("Plan created — resume facts were not changed.");
      router.push({ pathname: "/career-potential/plan/[id]", params: { id: plan.plan_id } });
    } catch (e) {
      setError(userFacingCpiError(e));
    } finally {
      setBusy(false);
    }
  };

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
        <Text style={styles.headerTitle}>Pathway</Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel="Loading pathway…">
          <ActivityIndicator color={colors.jade} />
          <Text style={styles.muted}>Loading pathway…</Text>
        </View>
      ) : null}

      {!loading && error && !pathway ? (
        <DataState
          kind="error"
          title="Couldn’t load this pathway"
          body={error}
          actionLabel="Try again"
          onAction={() => void load()}
          secondaryLabel="Go back"
          onSecondary={() => router.back()}
        />
      ) : null}

      {!loading && pathway ? (
        <>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.eyebrow}>{kindLabel(pathway.kind).toUpperCase()}</Text>
            <Text style={styles.title}>{pathway.to_occupation_name}</Text>
            {pathway.from_occupation_names?.length ? (
              <Text style={styles.muted}>From: {pathway.from_occupation_names.join(", ")}</Text>
            ) : null}
            <Text style={styles.body}>{pathway.why_relevant}</Text>
            <Text style={styles.limit}>{pathway.note}</Text>

            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Readiness (evidence overlap)</Text>
              <Text style={styles.body}>{readinessLabel(pathway.readiness?.state)}</Text>
              <Text style={styles.muted}>{pathway.readiness?.summary}</Text>
              <Text style={styles.limit}>{pathway.readiness?.disclaimer}</Text>
            </View>

            <Text style={styles.sectionTitle}>Missing or unverified</Text>
            {(pathway.missing_or_unverified || []).length === 0 ? (
              <Text style={styles.muted}>No mandatory gaps labelled for this analysis.</Text>
            ) : (
              <View style={styles.pills}>
                {(pathway.missing_or_unverified || []).map((m, i) => (
                  <Text key={`${m.display_name}-${i}`} style={styles.pill}>
                    {m.display_name} · {m.status}
                  </Text>
                ))}
              </View>
            )}

            <Text style={styles.sectionTitle}>Development ideas</Text>
            {/* Brilliant-style path: numbered nodes joined by a rail, one step per idea. */}
            {(pathway.development_recommendations || []).slice(0, 6).map((r, i, all) => (
              <View key={r.recommendation_id} style={styles.step}>
                <View style={styles.rail}>
                  <View style={styles.node}>
                    <Text style={styles.nodeText}>{i + 1}</Text>
                  </View>
                  {i < all.length - 1 ? <View style={styles.railLine} /> : null}
                </View>
                <View style={[styles.panel, styles.stepBody]}>
                <Text style={styles.panelTitle}>{r.objective}</Text>
                <Text style={styles.muted}>{r.why}</Text>
                {(r.suggested_actions || []).slice(0, 3).map((a, i) => (
                  <Text key={i} style={styles.body}>
                    · {a}
                  </Text>
                ))}
                </View>
              </View>
            ))}

            {error ? <Text style={styles.error}>{error}</Text> : null}
            {info ? <Text style={styles.info}>{info}</Text> : null}
            <View style={{ height: 24 }} />
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            <Button
              label={busy ? "Creating…" : "Create development plan"}
              loading={busy}
              disabled={busy}
              onPress={() => void onCreatePlan()}
            />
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
  backMark: { fontSize: fontSizes.headline, color: colors.ink, marginTop: -2 },
  headerTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.lead,
    fontWeight: "600",
    color: colors.ink,
  },
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingBottom: 140,
    gap: 12,
  },
  eyebrow: { fontSize: fontSizes.label, fontWeight: "600", color: colors.jade, letterSpacing: 0.4 },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.title,
    fontWeight: "600",
    color: colors.ink,
  },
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
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    fontSize: fontSizes.small,
    color: colors["on-tint-amber"],
    backgroundColor: colors["tint-amber"],
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.tag,
    overflow: "hidden",
  },
  step: { flexDirection: "row", gap: 12 },
  rail: { alignItems: "center", width: 28 },
  node: {
    width: 28,
    height: 28,
    borderRadius: radii.tag,
    backgroundColor: colors["tint-green"],
    alignItems: "center",
    justifyContent: "center",
  },
  nodeText: { fontSize: fontSizes.small, fontWeight: "700", color: colors["on-tint-green"] },
  railLine: { flex: 1, width: 2, marginVertical: 4, backgroundColor: colors.line },
  stepBody: { flex: 1, marginBottom: 12 },
  panelTitle: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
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
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  stateTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: colors.ink, textAlign: "center" },
  error: { fontSize: fontSizes.small, color: colors.danger },
  info: { fontSize: fontSizes.small, color: colors.jade },
});
