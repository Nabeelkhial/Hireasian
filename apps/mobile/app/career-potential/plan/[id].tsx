import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import {
  addMilestone,
  fetchPlan,
  patchPlan,
  userFacingCpiError,
  type CpiPlan,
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
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

export default function DevelopmentPlanScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [plan, setPlan] = useState<CpiPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id || !accessToken) {
      setLoading(false);
      setError("Sign in to view this plan.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setPlan(await fetchPlan(id));
    } catch (e) {
      setError(userFacingCpiError(e));
    } finally {
      setLoading(false);
    }
  }, [id, accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const onAdd = async () => {
    if (!plan || !milestoneTitle.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await addMilestone(plan.plan_id, milestoneTitle.trim());
      setPlan(next);
      setMilestoneTitle("");
    } catch (e) {
      setError(userFacingCpiError(e));
    } finally {
      setBusy(false);
    }
  };

  const markComplete = async () => {
    if (!plan || busy) return;
    setBusy(true);
    try {
      setPlan(await patchPlan(plan.plan_id, { status: "completed" }));
    } catch (e) {
      setError(userFacingCpiError(e));
    } finally {
      setBusy(false);
    }
  };

  const milestones = plan?.body?.milestones || [];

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
        <Text style={styles.headerTitle}>Development plan</Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel="Loading plan…">
          <ActivityIndicator color={colors.jade} />
          <Text style={styles.muted}>Loading plan…</Text>
        </View>
      ) : null}

      {!loading && error && !plan ? (
        <DataState
          kind="error"
          title="Couldn’t load this plan"
          body={error}
          actionLabel="Try again"
          onAction={() => void load()}
          secondaryLabel="Go back"
          onSecondary={() => router.back()}
        />
      ) : null}

      {!loading && plan ? (
        <>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>{plan.title}</Text>
            <Text style={styles.muted}>
              {plan.status} · {plan.horizon} term · pathway {plan.pathway_id}
            </Text>
            <Text style={styles.limit}>
              Horizons are planning aids (0–3 months / 3–12 months / 1–3 years) — not promised
              outcomes. Resume facts are never silently changed.
            </Text>

            <Text style={styles.sectionTitle}>Milestones</Text>
            {milestones.length === 0 ? (
              <Text style={styles.muted}>No milestones yet.</Text>
            ) : (
              // Wealthfront plan pattern: progress summary, then a checklist stepper.
              <View style={styles.panel}>
                <Text style={styles.muted}>
                  {milestones.filter(isDone).length} of {milestones.length} done
                </Text>
                <View style={styles.track}>
                  <View
                    style={[styles.trackFill, { width: `${Math.round((milestones.filter(isDone).length / milestones.length) * 100)}%` }]}
                  />
                </View>
                {milestones.map((m) => (
                  <View key={m.milestone_id} style={styles.checkRow}>
                    <View style={[styles.check, isDone(m) && styles.checkOn]}>
                      {isDone(m) ? <Text style={styles.checkMark}>✓</Text> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.panelTitle, isDone(m) && styles.doneTitle]}>{m.title}</Text>
                      <Text style={styles.muted}>{m.status || "open"}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            <Text style={styles.sectionTitle}>Add milestone</Text>
            <TextInput
              accessibilityLabel="New milestone title"
              value={milestoneTitle}
              onChangeText={setMilestoneTitle}
              placeholder="e.g. Document SQL reporting ownership"
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Text style={styles.sectionTitle}>Revision history</Text>
            {(plan.revision_history || []).slice(-8).map((h, i) => (
              <Text key={i} style={styles.muted}>
                {String(h.at || "")} · {String(h.event || "")}
              </Text>
            ))}
            <View style={{ height: 24 }} />
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            <Button
              label={busy ? "Saving…" : "Add milestone"}
              loading={busy}
              disabled={busy || !milestoneTitle.trim()}
              onPress={() => void onAdd()}
            />
            {plan.status !== "completed" ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void markComplete()}
                style={styles.linkBtn}
              >
                <Text style={styles.link}>Mark plan completed</Text>
              </Pressable>
            ) : null}
          </View>
        </>
      ) : null}
    </View>
  );
}

const isDone = (m: { status?: string | null }) => m.status === "done" || m.status === "completed";

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  track: { height: 6, borderRadius: radii.tag, backgroundColor: colors.divider, overflow: "hidden", marginBottom: 6 },
  trackFill: { height: "100%", backgroundColor: colors.jade },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  check: {
    width: 24,
    height: 24,
    borderRadius: radii.tag,
    borderWidth: 2,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { backgroundColor: colors.jade, borderColor: colors.jade },
  checkMark: { color: colors.surface, fontSize: fontSizes.small, fontWeight: "700" },
  doneTitle: { textDecorationLine: "line-through", color: colors.muted },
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
    paddingBottom: 160,
    gap: 12,
  },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.heading,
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
    gap: 4,
    flexShrink: 0,
  },
  panelTitle: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  muted: { fontSize: fontSizes.small, color: colors.muted, lineHeight: 18 },
  limit: { fontSize: fontSizes.label, color: colors.muted, lineHeight: 16 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.button,
    paddingHorizontal: 12,
    fontSize: fontSizes.body,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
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
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  error: { fontSize: fontSizes.small, color: colors.danger },
});
