import { DataState } from "@/components/ui/DataState";
import { fetchCpiSnapshots, userFacingCpiError, type CpiAnalysis } from "@/lib/career/potential";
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

export default function CareerHistoryScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [rows, setRows] = useState<CpiAnalysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      setError("Sign in to view history.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setRows(await fetchCpiSnapshots());
    } catch (e) {
      setError(userFacingCpiError(e));
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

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
        <Text style={styles.headerTitle}>Career history</Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel="Loading history…">
          <ActivityIndicator color={colors.jade} />
          <Text style={styles.muted}>Loading history…</Text>
        </View>
      ) : null}

      {!loading && error ? (
        <DataState
          kind="error"
          title="Couldn’t load history"
          body={error}
          actionLabel="Try again"
          onAction={() => void load()}
          secondaryLabel="Go back"
          onSecondary={() => router.back()}
        />
      ) : null}

      {!loading && !error ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.muted}>
            Previous CPI snapshots for your account. Employer-invisible without your authorisation.
          </Text>
          {rows.length === 0 ? (
            <View style={styles.bleed}>
              <DataState
                kind="empty"
                title="No snapshots yet"
                body="Run a Career Potential analysis and each snapshot will be listed here."
                actionLabel="Open Career Potential"
                onAction={() => router.replace("/career-potential")}
              />
            </View>
          ) : (
            rows.map((r) => (
              // Oura report-list pattern: lead with when, then what it found.
              <View key={r.snapshot_id} style={styles.panel}>
                <Text style={styles.panelTitle}>
                  {r.stored_at
                    ? new Date(r.stored_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
                    : "Earlier analysis"}
                </Text>
                <Text style={styles.muted}>
                  {(r.pathways || []).length} pathways found · engine {r.engine_version || "cp-2.0.0"}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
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
  scroll: { paddingHorizontal: parseInt(space.screenX, 10), gap: 12, paddingBottom: 40 },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: parseInt(space.card, 10),
    gap: 4,
    flexShrink: 0,
  },
  bleed: { marginHorizontal: -parseInt(space.screenX, 10) },
  panelTitle: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  muted: { fontSize: fontSizes.small, color: colors.muted, lineHeight: 18 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  stateTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: colors.ink, textAlign: "center" },
});
