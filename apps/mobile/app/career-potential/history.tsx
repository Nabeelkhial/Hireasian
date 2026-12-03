import { Button } from "@/components/ui/Button";
import { fetchCpiSnapshots, userFacingCpiError, type CpiAnalysis } from "@/lib/career/potential";
import { useSessionStore } from "@/stores/session";
import { colors, radius, space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function CareerHistoryScreen() {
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
        <View style={styles.center}>
          <ActivityIndicator color={colors.jade} />
        </View>
      ) : null}

      {!loading && error ? (
        <View style={styles.center}>
          <Text style={styles.stateTitle}>{error}</Text>
          <Button label="Try again" onPress={() => void load()} />
        </View>
      ) : null}

      {!loading && !error ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.muted}>
            Previous CPI snapshots for your account. Employer-invisible without your authorisation.
          </Text>
          {rows.length === 0 ? (
            <Text style={styles.muted}>No snapshots yet.</Text>
          ) : (
            rows.map((r) => (
              <View key={r.snapshot_id} style={styles.panel}>
                <Text style={styles.panelTitle}>{r.engine_version || "cp-2.0.0"}</Text>
                <Text style={styles.muted}>
                  {(r.pathways || []).length} pathways · snapshot {r.snapshot_id.slice(0, 8)}…
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      ) : null}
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
    marginBottom: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  backMark: { fontSize: 28, color: colors.ink, marginTop: -2 },
  headerTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 17,
    fontWeight: "600",
    color: colors.ink,
  },
  scroll: { paddingHorizontal: parseInt(space.screenX, 10), gap: 12, paddingBottom: 40 },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: parseInt(radius.card, 10),
    padding: parseInt(space.card, 10),
    gap: 4,
    flexShrink: 0,
  },
  panelTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  stateTitle: { fontSize: 16, fontWeight: "600", color: colors.ink, textAlign: "center" },
});
