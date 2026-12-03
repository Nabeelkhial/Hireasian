import { apiPost } from "@/lib/api";
import { capture } from "@/lib/analytics";
import { colors, radius, space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const REASONS = [
  { id: "scam", label: "Likely scam" },
  { id: "spam", label: "Spam or duplicate" },
  { id: "misleading", label: "Misleading posting" },
  { id: "other", label: "Something else" },
] as const;

export default function JobReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const report = async (reason: string) => {
    if (!id || busy) return;
    setBusy(true);
    try {
      await apiPost(`/api/v1/jobs/${id}/report`, { reason, detail: "" });
      capture("job_reported", { job_id: id, reason });
      Alert.alert("Thanks", "We’ll review this posting.");
      router.back();
    } catch (e) {
      Alert.alert("Couldn’t report", e instanceof Error ? e.message : "Try again");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
      <Text style={styles.title}>Report this job</Text>
      <Text style={styles.body}>
        Flag scam or misleading postings. We never auto-answer right-to-work questions from a listing.
      </Text>
      <View style={styles.list}>
        {REASONS.map((r) => (
          <Pressable
            key={r.id}
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void report(r.id)}
            style={styles.row}
          >
            <Text style={styles.rowText}>{r.label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.secondary}>
        <Text style={styles.secondaryText}>Leave job</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
    paddingHorizontal: parseInt(space.screenX, 10),
    gap: 12,
  },
  title: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 28, color: colors.ink, marginTop: 24 },
  body: { fontSize: 15, lineHeight: 23, color: colors.muted, marginBottom: 8 },
  list: { borderRadius: 20, backgroundColor: colors.surface, overflow: "hidden" },
  row: {
    minHeight: 56,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  rowText: { fontSize: 16, fontWeight: "600", color: colors.ink },
  secondary: {
    marginTop: 16,
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { fontWeight: "600", color: colors.ink, fontSize: 16 },
});
