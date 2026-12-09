import { userFacingApiError } from "@/lib/apiErrors";
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import { capture } from "@/lib/analytics";
import { shareExportPayload } from "@/lib/settings/exportShare";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

const AI_PREF_KEY = "hireasian.settings.prefer_ai_drafts.v1";
const SALARY_PREF_KEY = "hireasian.settings.share_salary_target.v1";

export default function SettingsScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const candidate = useSessionStore((s) => s.candidate);
  const accessToken = useSessionStore((s) => s.accessToken);
  const clearSession = useSessionStore((s) => s.clearSession);
  const refreshMe = useSessionStore((s) => s.refreshMe);
  const [visible, setVisible] = useState(Boolean(candidate?.discoverable_to_employers));
  const [shareResume, setShareResume] = useState(
    candidate?.share_resume_on_apply === undefined ? true : Boolean(candidate.share_resume_on_apply),
  );
  const [salary, setSalary] = useState(false);
  const [aiTailor, setAiTailor] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    setVisible(Boolean(candidate?.discoverable_to_employers));
    setShareResume(
      candidate?.share_resume_on_apply === undefined
        ? true
        : Boolean(candidate.share_resume_on_apply),
    );
  }, [candidate?.discoverable_to_employers, candidate?.share_resume_on_apply]);

  useEffect(() => {
    void (async () => {
      const [ai, sal] = await Promise.all([
        AsyncStorage.getItem(AI_PREF_KEY),
        AsyncStorage.getItem(SALARY_PREF_KEY),
      ]);
      if (ai != null) setAiTailor(ai === "1");
      if (sal != null) setSalary(sal === "1");
    })();
  }, []);

  const onDiscoverabilityChange = async (next: boolean) => {
    const previous = visible;
    setVisible(next);
    try {
      await apiPatch<{ data: { discoverable_to_employers: boolean } }>(
        "/api/v1/employer/candidate/privacy",
        { discoverable_to_employers: next },
      );
      capture("discoverability_toggled", { enabled: next });
      await refreshMe();
    } catch (e) {
      setVisible(previous);
      Alert.alert("Couldn’t update privacy", userFacingApiError(e, "Try again"));
    }
  };

  const onShareResumeChange = async (next: boolean) => {
    const previous = shareResume;
    setShareResume(next);
    try {
      await apiPatch("/api/v1/employer/candidate/privacy", {
        discoverable_to_employers: visible,
        share_resume_on_apply: next,
      });
      await refreshMe();
    } catch (e) {
      setShareResume(previous);
      Alert.alert("Couldn’t update privacy", userFacingApiError(e, "Try again"));
    }
  };

  const onSalaryPrefChange = async (next: boolean) => {
    setSalary(next);
    await AsyncStorage.setItem(SALARY_PREF_KEY, next ? "1" : "0");
    if (!accessToken) return;
    try {
      await apiPatch("/api/v1/auth/me", {
        profile: { share_salary_target: next },
      });
    } catch {
      // Local preference still saved; profile sync best-effort
    }
  };

  const onAiPrefChange = async (next: boolean) => {
    setAiTailor(next);
    await AsyncStorage.setItem(AI_PREF_KEY, next ? "1" : "0");
  };

  const exportData = async () => {
    if (exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      const data = await apiGet<Record<string, unknown>>("/api/v1/auth/me/export");
      const result = await shareExportPayload(data);
      if (!result.ok) {
        throw new Error(result.error || "Couldn’t share your export.");
      }
      capture("data_export_requested", {
        applications: Array.isArray(data.applications) ? data.applications.length : 0,
        bytes: result.bytes ?? 0,
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Try again";
      setExportError(message);
      Alert.alert("Export failed", message, [
        { text: "Dismiss", style: "cancel" },
        { text: "Retry", onPress: () => void exportData() },
      ]);
    } finally {
      setExporting(false);
    }
  };

  const deleteAccount = async () => {
    if (confirmText.trim() !== "DELETE") {
      Alert.alert("Type DELETE", "Confirm by typing DELETE exactly.");
      return;
    }
    setBusy(true);
    try {
      await apiPost("/api/v1/auth/me/delete", { confirm: "DELETE" });
      capture("account_deletion_scheduled", { days: 30 });
      await clearSession();
      router.replace("/session-expired");
    } catch (e) {
      Alert.alert("Couldn’t delete", userFacingApiError(e, "Try again"));
    } finally {
      setBusy(false);
    }
  };

  const Row = ({
    title,
    body,
    onPress,
    danger,
    trailing,
    testID,
  }: {
    title: string;
    body?: string;
    onPress?: () => void;
    danger?: boolean;
    trailing?: ReactNode;
    testID?: string;
  }) => (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={!onPress}
      onPress={onPress}
      style={styles.row}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.rowTitle, danger && styles.dangerText]}>{title}</Text>
        {body ? <Text style={styles.rowBody}>{body}</Text> : null}
      </View>
      {trailing}
      {onPress && !trailing ? <Text style={styles.chev}>›</Text> : null}
    </Pressable>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backMark}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.section}>Account</Text>
        <View style={styles.card}>
          <Row title="Email" body={candidate?.email || "—"} />
          <Row
            title="Subscription"
            body={candidate?.plan ? `${candidate.plan} plan` : "Free plan"}
            onPress={() => router.push("/paywall")}
          />
          <Row title="Resumes" body="Master resume on your profile" onPress={() => router.push("/resume")} />
          <Row
            title="Notifications"
            body="Matches, replies, reminders"
            onPress={() => router.push("/notifications")}
          />
          <Row
            title="Autonomous apply"
            body="Opt in, pause, revoke — assisted remains default"
            onPress={() => router.push("/autonomous-apply")}
          />
        </View>

        <Text style={styles.section}>Privacy</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.rowTitle}>Visible to employers</Text>
              <Text style={styles.rowBody}>Only verified employers</Text>
            </View>
            <Switch
              accessibilityLabel="Visible to employers"
              value={visible}
              onValueChange={(v) => void onDiscoverabilityChange(v)}
              trackColor={{ false: colors.line, true: colors.jade }}
            />
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.rowTitle}>Share resume on apply</Text>
              <Text style={styles.rowBody}>When you apply, attach your resume package</Text>
            </View>
            <Switch
              accessibilityLabel="Share resume on apply"
              value={shareResume}
              onValueChange={(v) => void onShareResumeChange(v)}
              trackColor={{ false: colors.line, true: colors.jade }}
            />
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.rowTitle}>Show my salary target</Text>
              <Text style={styles.rowBody}>
                Saved on this device and your profile preference — employers only see it if you share
              </Text>
            </View>
            <Switch
              accessibilityLabel="Show my salary target"
              value={salary}
              onValueChange={(v) => void onSalaryPrefChange(v)}
              trackColor={{ false: colors.line, true: colors.jade }}
            />
          </View>
          <View style={[styles.row, styles.rowLast]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.rowTitle}>Prefer AI-assisted drafts</Text>
              <Text style={styles.rowBody}>
                Saved on this device — live AI stays off unless configured. You still approve every draft.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Prefer AI-assisted drafts"
              value={aiTailor}
              onValueChange={(v) => void onAiPrefChange(v)}
              trackColor={{ false: colors.line, true: colors.jade }}
            />
          </View>
        </View>

        <Text style={styles.section}>Your data</Text>
        <View style={styles.card}>
          <Row
            title="Export everything"
            body={
              exporting
                ? "Preparing your export…"
                : exportError
                  ? `Last attempt failed — ${exportError}. Tap to retry.`
                  : "Profile, applications, AI chats — opens the share sheet"
            }
            onPress={exporting ? undefined : () => void exportData()}
            trailing={exporting ? <ActivityIndicator color={colors.jade} /> : undefined}
          />
          <Row
            title="Delete account"
            body="Removes all data within 30 days"
            danger
            testID="settings-delete-account"
            onPress={() => setDeleteOpen((v) => !v)}
            trailing={<Text style={styles.permBadge}>Permanent</Text>}
          />
        </View>

        {deleteOpen ? (
          <View style={styles.deleteBox} testID="settings-delete-confirm">
            <Text style={styles.deleteCopy}>
              Type DELETE to schedule permanent removal in 30 days. Signing in again cancels it.
            </Text>
            <TextInput
              testID="settings-delete-confirm-input"
              accessibilityLabel="Type DELETE to confirm"
              value={confirmText}
              onChangeText={setConfirmText}
              autoCapitalize="characters"
              placeholder="DELETE"
              placeholderTextColor={colors.muted}
              style={styles.deleteInput}
            />
            <Pressable
              testID="settings-delete-confirm-submit"
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void deleteAccount()}
              style={styles.deleteBtn}
            >
              <Text style={styles.deleteBtnText}>{busy ? "Scheduling…" : "Delete account"}</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void clearSession();
            router.replace("/welcome");
          }}
          style={styles.logout}
        >
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </ScrollView>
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
  scroll: { paddingHorizontal: parseInt(space.screenX, 10), paddingBottom: 40, gap: 12 },
  section: {
    marginTop: 12,
    fontSize: fontSizes.label,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    color: colors.muted,
  },
  card: { borderRadius: radii.card, backgroundColor: colors.surface, overflow: "hidden" },
  row: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  rowLast: { borderBottomWidth: 0 },
  rowTitle: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  rowBody: { fontSize: fontSizes.small, color: colors.muted, lineHeight: 18 },
  chev: { fontSize: fontSizes.heading, color: colors.muted },
  dangerText: { color: colors.danger },
  permBadge: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.tag,
    backgroundColor: colors["tint-amber"],
    color: colors.danger,
    overflow: "hidden",
  },
  deleteBox: { gap: 12, marginTop: 8 },
  deleteCopy: { fontSize: fontSizes.body, lineHeight: 20, color: colors.muted },
  deleteInput: {
    height: 48,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    color: colors.ink,
    fontWeight: "600",
  },
  deleteBtn: {
    height: 52,
    borderRadius: radii.button,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtnText: { color: colors.surface, fontWeight: "600", fontSize: fontSizes.lead },
  logout: { marginTop: 24, alignItems: "center", paddingVertical: 16 },
  logoutText: { fontSize: fontSizes.body, fontWeight: "600", color: colors.danger },
});
