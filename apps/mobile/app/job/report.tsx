import { userFacingApiError } from "@/lib/apiErrors";
import { DataState } from "@/components/ui/DataState";
import { apiPost } from "@/lib/api";
import { capture } from "@/lib/analytics";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

const REASONS = [
  { id: "scam", label: "Likely scam" },
  { id: "spam", label: "Spam or duplicate" },
  { id: "misleading", label: "Misleading posting" },
  { id: "other", label: "Something else" },
] as const;

const DETAIL_MAX = 2000;

const SCAM_SIGNS = [
  "Asks you to pay a fee, buy equipment or send money before you start",
  "Asks for bank details, passport or ID before an interview or offer",
  "Moves the chat to a private messenger straight away",
  "Promises very high pay for little work",
];

export default function JobReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [detail, setDetail] = useState("");
  const [sent, setSent] = useState(false);

  const submit = async () => {
    if (!id || busy || !reason) return;
    setBusy(true);
    try {
      await apiPost(`/api/v1/jobs/${id}/report`, { reason, detail: detail.trim() });
      capture("job_reported", { job_id: id, reason, has_detail: detail.trim().length > 0 });
      setSent(true);
    } catch (e) {
      Alert.alert("Couldn’t report", userFacingApiError(e, "Try again"));
    } finally {
      setBusy(false);
    }
  };

  // LinkedIn / Lloyds pattern: confirm the report in place instead of a dismissable alert.
  if (sent) {
    return (
      <DataState
        fill
        kind="empty"
        glyph="✓"
        title="Thanks for reporting"
        body="We’ll review this posting. If it breaks our rules, we take it down and stop showing it to candidates."
        actionLabel="Back to Discover"
        onAction={() => router.replace("/(tabs)/discover")}
        secondaryLabel="Back to the job"
        onSecondary={() => router.back()}
      />
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <Text accessibilityRole="header" style={styles.title}>
          Report this job
        </Text>
        <Text style={styles.body}>
          Flag scam or misleading postings. We never auto-answer right-to-work questions from a
          listing.
        </Text>

        <View style={styles.warning} accessibilityRole="summary">
          <Text style={styles.warningTitle}>Scam warning signs</Text>
          {SCAM_SIGNS.map((s) => (
            <View key={s} style={styles.warningRow}>
              <Text style={styles.warningDot}>•</Text>
              <Text style={styles.warningText}>{s}</Text>
            </View>
          ))}
          <Text style={styles.warningText}>
            Real employers don’t charge to apply. If something feels off, don’t share personal or
            payment details — report it here.
          </Text>
        </View>

        <View accessibilityRole="radiogroup" style={styles.list}>
          {REASONS.map((r, i) => {
            const on = reason === r.id;
            return (
              <Pressable
                key={r.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: on, disabled: busy }}
                disabled={busy}
                onPress={() => setReason(r.id)}
                style={[styles.row, i === REASONS.length - 1 && styles.rowLast]}
              >
                <Text style={styles.rowText}>{r.label}</Text>
                <View style={[styles.radio, on && styles.radioOn]}>
                  {on ? <View style={styles.radioDot} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Details (optional)</Text>
          <TextInput
            accessibilityLabel="Details (optional)"
            multiline
            maxLength={DETAIL_MAX}
            value={detail}
            onChangeText={setDetail}
            editable={!busy}
            placeholder="What made this look wrong? Don’t include passwords or card numbers."
            placeholderTextColor={theme.muted}
            textAlignVertical="top"
            style={styles.input}
          />
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.count, detail.length >= DETAIL_MAX && styles.countMax]}
          >
            {detail.length}/{DETAIL_MAX}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !reason || busy, busy }}
          disabled={!reason || busy}
          onPress={() => void submit()}
          style={[styles.primary, (!reason || busy) && styles.primaryDisabled]}
        >
          <Text style={[styles.primaryText, (!reason || busy) && styles.primaryTextDisabled]}>
            {busy ? "Sending…" : reason ? "Send report" : "Choose a reason to continue"}
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.secondary}>
          <Text style={styles.secondaryText}>Leave job</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.paper },
    scroll: { paddingHorizontal: parseInt(space.screenX, 10), gap: 12 },
    title: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.headline,
      color: theme.ink,
      marginTop: 24,
    },
    body: { fontSize: fontSizes.body, lineHeight: 23, color: theme.muted, marginBottom: 4 },
    warning: {
      padding: 14,
      borderRadius: radii.button,
      backgroundColor: theme["tint-amber"],
      gap: 6,
      flexShrink: 0,
    },
    warningTitle: { fontSize: fontSizes.body, fontWeight: "700", color: theme["on-tint-amber"] },
    warningRow: { flexDirection: "row", gap: 8 },
    warningDot: { fontSize: fontSizes.small, lineHeight: 19, color: theme["on-tint-amber"] },
    warningText: { flex: 1, fontSize: fontSizes.small, lineHeight: 19, color: theme["on-tint-amber"] },
    list: {
      borderRadius: radii.card,
      backgroundColor: theme.surface,
      overflow: "hidden",
      flexShrink: 0,
    },
    row: {
      minHeight: 56,
      paddingHorizontal: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderBottomWidth: 1,
      borderBottomColor: theme.divider,
    },
    rowLast: { borderBottomWidth: 0 },
    rowText: { fontSize: fontSizes.lead, fontWeight: "600", color: theme.ink },
    radio: {
      width: 22,
      height: 22,
      borderRadius: radii.tag,
      borderWidth: 2,
      borderColor: theme.line,
      alignItems: "center",
      justifyContent: "center",
    },
    radioOn: { borderColor: theme.jade },
    radioDot: { width: 10, height: 10, borderRadius: radii.tag, backgroundColor: theme.jade },
    field: { gap: 6, flexShrink: 0 },
    label: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
    input: {
      minHeight: 120,
      padding: 14,
      borderRadius: radii.button,
      borderWidth: 1,
      borderColor: theme.line,
      backgroundColor: theme.surface,
      color: theme.ink,
      fontFamily: "Inter_400Regular",
      fontSize: fontSizes.body,
      lineHeight: 22,
    },
    count: {
      alignSelf: "flex-end",
      fontSize: fontSizes.label,
      color: theme.muted,
      fontVariant: ["tabular-nums"],
    },
    countMax: { color: theme.danger },
    primary: {
      marginTop: 8,
      height: 56,
      borderRadius: radii.button,
      backgroundColor: theme.jade,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    primaryDisabled: { backgroundColor: theme.line },
    primaryText: { color: theme.surface, fontWeight: "600", fontSize: fontSizes.lead },
    primaryTextDisabled: { color: theme.muted },
    secondary: {
      height: 56,
      borderRadius: radii.button,
      borderWidth: 1,
      borderColor: theme.line,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    secondaryText: { fontWeight: "600", color: theme.ink, fontSize: fontSizes.lead },
  });
