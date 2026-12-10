import { userFacingApiError } from "@/lib/apiErrors";
import { BrandLoader } from "@/components/brand/BrandLoader";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { capture } from "@/lib/analytics";
import { apiGet, apiPut } from "@/lib/api";
import {
  inAppAlertsCopy,
  normalizePrefs,
  pushStatusLabel,
  type NotificationPrefKey,
  type NotificationPrefs,
} from "@/lib/notifications/permissionHonesty";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

/**
 * Notification Preferences & In-App Alerts Setup.
 * Honest by design: in-app alerts are live; remote (OS) push is not wired in this build,
 * so this screen never asks for or claims OS notification permission.
 */
export default function NotificationsPermissionScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const copy = inAppAlertsCopy();

  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState<NotificationPrefKey | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSaveError(null);
    try {
      const res = await apiGet<{ data: Partial<NotificationPrefs> }>(
        "/api/v1/notifications/preferences",
      );
      setPrefs(normalizePrefs(res.data));
    } catch (e) {
      setPrefs(null);
      setError(userFacingApiError(e, "Could not load your preferences"));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const toggle = async (key: NotificationPrefKey, next: boolean) => {
    if (!prefs || saving) return;
    const previous = prefs;
    const body = { ...prefs, [key]: next };
    setPrefs(body);
    setSaving(key);
    setSaveError(null);
    try {
      await apiPut("/api/v1/notifications/preferences", body);
      capture("notification_pref_updated", { key, enabled: next });
    } catch (e) {
      setPrefs(previous);
      setSaveError(userFacingApiError(e, "Couldn’t save that preference. Try again."));
    } finally {
      setSaving(null);
    }
  };

  const rows: Array<{ key: NotificationPrefKey; title: string; body: string }> = [
    {
      key: "in_app_enabled",
      title: "In-app alerts",
      body: "Matches, replies and reminders in your OpenJobClaw inbox. Active in this build.",
    },
    {
      key: "email_enabled",
      title: "Email updates",
      body: copy.emailNote,
    },
    {
      key: "push_enabled",
      title: "Push notifications",
      body: `${copy.pushNote} ${pushStatusLabel(prefs)}.`,
    },
  ];

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={styles.backBtn}
        >
          <Text style={styles.backMark}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle} accessibilityRole="header">
          Notification preferences
        </Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <BrandLoader variant="inline" label="Loading preferences…" style={{ marginTop: 16 }} />
      ) : null}

      {!loading && error ? (
        <DataState
          kind="error"
          title="Couldn’t load preferences"
          body={error}
          actionLabel="Try again"
          onAction={() => void load()}
          secondaryLabel="Back to inbox"
          onSecondary={() => router.replace("/notifications")}
        />
      ) : null}

      {!loading && !error && prefs ? (
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>Set up in-app alerts</Text>
          <Text style={styles.lead}>{copy.body}</Text>

          <View style={styles.notice} accessibilityRole="summary">
            <Text style={styles.noticeTitle}>Remote push is rolling out</Text>
            <Text style={styles.noticeBody}>
              This build does not ask your phone for notification permission, and we won’t say push
              is on until it is. Your choices below are saved to your account.
            </Text>
          </View>

          {saveError ? (
            <Text style={styles.saveError} accessibilityRole="alert">
              {saveError}
            </Text>
          ) : null}

          <View style={styles.card}>
            {rows.map((r, i) => (
              <View
                key={r.key}
                style={[styles.prefRow, i === rows.length - 1 && styles.prefRowLast]}
              >
                <View style={styles.prefText}>
                  <Text style={styles.rowTitle}>{r.title}</Text>
                  <Text style={styles.rowBody}>{r.body}</Text>
                </View>
                <Switch
                  accessibilityLabel={r.title}
                  value={prefs[r.key]}
                  disabled={saving !== null}
                  onValueChange={(v) => void toggle(r.key, v)}
                  trackColor={{ false: colors.line, true: colors.jade }}
                />
              </View>
            ))}
          </View>

          <Button label="Open inbox" onPress={() => router.replace("/notifications")} />
        </ScrollView>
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
    headerTitle: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.lead,
      fontWeight: "600",
      color: colors.ink,
    },
    scroll: { paddingHorizontal: parseInt(space.screenX, 10), gap: 16 },
    title: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.headline,
      color: colors.ink,
      letterSpacing: -0.5,
    },
    lead: { fontFamily: "Inter_400Regular", fontSize: fontSizes.body, lineHeight: 23, color: colors.muted },
    notice: {
      borderRadius: radii.button,
      padding: 16,
      gap: 4,
      backgroundColor: colors["tint-amber"],
      flexShrink: 0,
    },
    noticeTitle: {
      fontFamily: "Inter_600SemiBold",
      fontSize: fontSizes.body,
      fontWeight: "600",
      color: colors["on-tint-amber"],
    },
    noticeBody: { fontFamily: "Inter_400Regular", fontSize: fontSizes.small, lineHeight: 19, color: colors["on-tint-amber"] },
    saveError: { fontSize: fontSizes.small, color: colors.danger },
    card: { borderRadius: radii.card, backgroundColor: colors.surface, overflow: "hidden", flexShrink: 0 },
    prefRow: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      minHeight: 64,
      flexDirection: "row",
      gap: 12,
      alignItems: "center",
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    prefRowLast: { borderBottomWidth: 0 },
    prefText: { flex: 1, gap: 2 },
    rowTitle: {
      fontFamily: "Inter_600SemiBold",
      fontSize: fontSizes.body,
      fontWeight: "600",
      color: colors.ink,
    },
    rowBody: { fontFamily: "Inter_400Regular", fontSize: fontSizes.small, color: colors.muted, lineHeight: 18 },
  });
