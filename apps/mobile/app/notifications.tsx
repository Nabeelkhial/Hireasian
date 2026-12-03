import { BrandLoader } from "@/components/brand/BrandLoader";
import { apiGet, apiPost, apiPut } from "@/lib/api";
import { capture } from "@/lib/analytics";
import { colors, space } from "@hireasian/tokens";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const PREF_KEY = "hireasian.notif.allowed.v1";

type Notif = {
  id: string;
  kind: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

type Prefs = {
  email_enabled: boolean;
  push_enabled: boolean;
  in_app_enabled: boolean;
};

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [items, setItems] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const v = await AsyncStorage.getItem(PREF_KEY);
      setAllowed(v === "1");
      const list = await apiGet<{ data: Notif[]; meta?: { unread?: number } }>(
        "/api/v1/notifications?limit=50",
      );
      setItems(list.data || []);
      const count = await apiGet<{ data: { unread_count: number } }>(
        "/api/v1/notifications/unread-count",
      );
      setUnread(count.data?.unread_count ?? 0);
      const p = await apiGet<{ data: Prefs }>("/api/v1/notifications/preferences");
      setPrefs(p.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load notifications");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const markRead = async (id: string) => {
    try {
      await apiPost(`/api/v1/notifications/${id}/read`, {});
      capture("notification_opened", { id });
      await load();
    } catch {
      // keep list as-is
    }
  };

  const markAll = async () => {
    try {
      await apiPost("/api/v1/notifications/read-all", {});
      await load();
    } catch {
      // ignore
    }
  };

  const togglePref = async (key: keyof Prefs, next: boolean) => {
    if (!prefs) return;
    const previous = prefs;
    const body = { ...prefs, [key]: next };
    setPrefs(body);
    try {
      await apiPut("/api/v1/notifications/preferences", body);
      capture("notification_pref_updated", { key, enabled: next });
    } catch {
      setPrefs(previous);
    }
  };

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
        <Text style={styles.headerTitle}>Notifications{unread ? ` (${unread})` : ""}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Settings"
          onPress={() => router.push("/settings")}
          style={styles.backBtn}
        >
          <Text style={styles.gear}>⚙</Text>
        </Pressable>
      </View>

      {loading ? (
        <BrandLoader variant="inline" label="Loading inbox…" style={{ marginTop: 16 }} />
      ) : null}

      {error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Couldn’t load inbox</Text>
          <Text style={styles.emptyBody}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.cta}>
            <Text style={styles.ctaText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {!loading && !error ? (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {prefs ? (
            <View style={styles.card}>
              <View style={styles.prefRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>In-app notifications</Text>
                  <Text style={styles.rowBody}>
                    Inbox events stored on your account (for example confirmation nudges).
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="In-app notifications"
                  value={prefs.in_app_enabled}
                  onValueChange={(v) => void togglePref("in_app_enabled", v)}
                  trackColor={{ false: colors.line, true: colors.jade }}
                />
              </View>
              <View style={styles.prefRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Email updates</Text>
                  <Text style={styles.rowBody}>
                    Preference saved — outbound email is not sent until an ESP is connected. We never
                    invent “email sent” status.
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Email updates"
                  value={prefs.email_enabled}
                  onValueChange={(v) => void togglePref("email_enabled", v)}
                  trackColor={{ false: colors.line, true: colors.jade }}
                />
              </View>
              <View style={[styles.prefRow, styles.prefRowLast]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Push notifications</Text>
                  <Text style={styles.rowBody}>
                    Preference saved for later. Device push is not connected in this build
                    {allowed ? "" : " — allow OS permission when you are ready"}.
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Push notifications"
                  value={prefs.push_enabled}
                  onValueChange={(v) => void togglePref("push_enabled", v)}
                  trackColor={{ false: colors.line, true: colors.jade }}
                />
              </View>
            </View>
          ) : null}

          {items.length === 0 ? (
            <View style={styles.emptyInline}>
              <Text style={styles.emptyTitle}>No notifications yet</Text>
              <Text style={styles.emptyBody}>
                {allowed
                  ? "When in-app events arrive (for example interview updates), they will show here. Nothing is fabricated."
                  : "Allow device notifications for future push support. The in-app inbox above stays empty until real events exist."}
              </Text>
              {allowed === false ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push("/notifications-permission")}
                  style={styles.cta}
                >
                  <Text style={styles.ctaText}>Allow notifications</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <>
              <Pressable accessibilityRole="button" onPress={() => void markAll()} style={styles.markAll}>
                <Text style={styles.markAllText}>Mark all read</Text>
              </Pressable>
              <View style={styles.card}>
                {items.map((n, i) => (
                  <Pressable
                    key={n.id}
                    accessibilityRole="button"
                    onPress={() => void markRead(n.id)}
                    style={[styles.row, i === items.length - 1 && styles.rowLast, !n.read_at && styles.unread]}
                  >
                    <Text style={styles.rowTitle}>{n.title}</Text>
                    <Text style={styles.rowBody}>{n.body}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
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
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  backMark: { fontSize: 28, color: colors.ink, marginTop: -2 },
  gear: { fontSize: 16, color: colors.ink },
  headerTitle: { fontSize: 16, fontWeight: "600", color: colors.ink },
  scroll: { paddingHorizontal: parseInt(space.screenX, 10), paddingBottom: 40, gap: 16 },
  card: { borderRadius: 20, backgroundColor: colors.surface, overflow: "hidden" },
  prefRow: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  prefRowLast: { borderBottomWidth: 0 },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  rowLast: { borderBottomWidth: 0 },
  unread: { backgroundColor: "rgba(15, 118, 110, 0.06)" },
  rowTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  rowBody: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  empty: {
    flex: 1,
    paddingHorizontal: parseInt(space.screenX, 10),
    justifyContent: "center",
    gap: 12,
  },
  emptyInline: { gap: 12, paddingVertical: 24 },
  emptyTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 24,
    color: colors.ink,
  },
  emptyBody: { fontSize: 15, lineHeight: 23, color: colors.muted },
  cta: {
    marginTop: 8,
    height: 56,
    borderRadius: 14,
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { color: colors.surface, fontWeight: "600", fontSize: 16 },
  markAll: { alignSelf: "flex-end" },
  markAllText: { color: colors.jade, fontWeight: "600", fontSize: 14 },
});
