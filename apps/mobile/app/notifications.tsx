import { userFacingApiError } from "@/lib/apiErrors";
import { BrandLoader } from "@/components/brand/BrandLoader";
import { DataState } from "@/components/ui/DataState";
import { capture } from "@/lib/analytics";
import { postedAge } from "@/lib/jobs/format";
import { apiGet, apiPost } from "@/lib/api";
import { DURATION, easeOutStrong } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { inAppAlertsCopy } from "@/lib/notifications/permissionHonesty";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

type Notif = {
  id: string;
  kind: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

/** Unread dot + row tint fade out when an item is marked read. Reduced motion = instant. */
function UnreadIndicator({
  unread,
  colors,
  reduceMotion,
}: {
  unread: boolean;
  colors: ThemeColors;
  reduceMotion: boolean;
}) {
  const progress = useSharedValue(unread ? 1 : 0);

  useEffect(() => {
    const target = unread ? 1 : 0;
    if (reduceMotion) {
      progress.value = target;
      return;
    }
    progress.value = withTiming(target, { duration: DURATION.enter, easing: easeOutStrong });
  }, [unread, reduceMotion, progress]);

  const dotStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.6 + 0.4 * progress.value }],
  }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width: 10,
          height: 10,
          borderRadius: radii.tag,
          backgroundColor: colors.jade,
          marginTop: 5,
        },
        dotStyle,
      ]}
    />
  );
}

function RowTint({
  unread,
  colors,
  reduceMotion,
}: {
  unread: boolean;
  colors: ThemeColors;
  reduceMotion: boolean;
}) {
  const progress = useSharedValue(unread ? 1 : 0);
  useEffect(() => {
    const target = unread ? 1 : 0;
    if (reduceMotion) {
      progress.value = target;
      return;
    }
    progress.value = withTiming(target, { duration: DURATION.enter, easing: easeOutStrong });
  }, [unread, reduceMotion, progress]);
  const style = useAnimatedStyle(() => ({ opacity: progress.value * 0.1 }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: colors.jade },
        style,
      ]}
    />
  );
}

export default function NotificationsScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reduceMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const copy = inAppAlertsCopy();
  const [items, setItems] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setActionError(null);
    try {
      const list = await apiGet<{ data: Notif[]; meta?: { unread?: number } }>(
        "/api/v1/notifications?limit=50",
      );
      const rows = list.data || [];
      setItems(rows);
      let count = rows.filter((n) => !n.read_at).length;
      try {
        const res = await apiGet<{ data: { unread_count: number } }>(
          "/api/v1/notifications/unread-count",
        );
        count = res.data?.unread_count ?? count;
      } catch {
        // list already tells us unread rows; badge count is best-effort
      }
      setUnread(count);
    } catch (e) {
      setError(userFacingApiError(e, "Could not load notifications"));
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
    const target = items.find((n) => n.id === id);
    if (!target || target.read_at) return;
    const stamp = new Date().toISOString();
    setActionError(null);
    // Optimistic: dot fades out immediately; revert on failure.
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read_at: stamp } : n)));
    setUnread((c) => Math.max(0, c - 1));
    try {
      await apiPost(`/api/v1/notifications/${id}/read`, {});
      capture("notification_opened", { id });
    } catch (e) {
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read_at: null } : n)));
      setUnread((c) => c + 1);
      setActionError(userFacingApiError(e, "Couldn’t mark as read. Try again."));
    }
  };

  const markAll = async () => {
    const snapshot = items;
    const snapshotUnread = unread;
    const stamp = new Date().toISOString();
    setActionError(null);
    setItems((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: stamp })));
    setUnread(0);
    try {
      await apiPost("/api/v1/notifications/read-all", {});
    } catch (e) {
      setItems(snapshot);
      setUnread(snapshotUnread);
      setActionError(userFacingApiError(e, "Couldn’t mark all as read. Try again."));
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
        <Text style={styles.headerTitle} accessibilityRole="header">
          Notifications{unread ? ` (${unread})` : ""}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notification preferences"
          onPress={() => router.push("/notifications-permission")}
          style={styles.backBtn}
        >
          <Text style={styles.gear}>⚙</Text>
        </Pressable>
      </View>

      {loading ? (
        <BrandLoader variant="inline" label="Loading inbox…" style={{ marginTop: 16 }} />
      ) : null}

      {!loading && error ? (
        <DataState
          kind="error"
          title="Couldn’t load inbox"
          body={error}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : null}

      {!loading && !error ? (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {actionError ? (
            <Text style={styles.actionError} accessibilityRole="alert">
              {actionError}
            </Text>
          ) : null}

          {items.length === 0 ? (
            <DataState
              kind="empty"
              title="No notifications yet"
              body={`${copy.body} Nothing here is fabricated — real events show up as they happen.`}
              actionLabel="Notification preferences"
              onAction={() => router.push("/notifications-permission")}
            />
          ) : (
            <>
              <View style={styles.listHead}>
                <Text style={styles.listHeadText}>
                  {unread ? `${unread} unread` : "All caught up"}
                </Text>
                {unread ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void markAll()}
                    style={styles.markAll}
                  >
                    <Text style={styles.markAllText}>Mark all read</Text>
                  </Pressable>
                ) : null}
              </View>
              <View style={styles.card}>
                {items.map((n, i) => {
                  const isUnread = !n.read_at;
                  return (
                    <Pressable
                      key={n.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${isUnread ? "Unread. " : ""}${n.title}`}
                      accessibilityHint={isUnread ? "Marks this notification as read" : undefined}
                      onPress={() => void markRead(n.id)}
                      style={[styles.row, i === items.length - 1 && styles.rowLast]}
                    >
                      <RowTint unread={isUnread} colors={colors} reduceMotion={reduceMotion} />
                      <View style={styles.rowText}>
                        <Text style={styles.rowTitle}>{n.title}</Text>
                        <Text style={styles.rowBody}>{n.body}</Text>
                        {postedAge(n.created_at) ? (
                          <Text style={styles.rowAge}>{postedAge(n.created_at)}</Text>
                        ) : null}
                      </View>
                      <UnreadIndicator
                        unread={isUnread}
                        colors={colors}
                        reduceMotion={reduceMotion}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/notifications-permission")}
            style={styles.prefLink}
          >
            <Text style={styles.prefLinkText}>Notification preferences</Text>
          </Pressable>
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
    gear: { fontSize: fontSizes.lead, color: colors.ink },
    headerTitle: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.lead,
      fontWeight: "600",
      color: colors.ink,
    },
    scroll: { paddingHorizontal: parseInt(space.screenX, 10), paddingBottom: 40, gap: 16 },
    card: { borderRadius: radii.card, backgroundColor: colors.surface, overflow: "hidden" },
    row: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      minHeight: 64,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
      flexShrink: 0,
    },
    rowLast: { borderBottomWidth: 0 },
    rowText: { flex: 1, gap: 4 },
    rowTitle: {
      fontFamily: "Inter_600SemiBold",
      fontSize: fontSizes.body,
      fontWeight: "600",
      color: colors.ink,
    },
    rowBody: { fontFamily: "Inter_400Regular", fontSize: fontSizes.small, color: colors.muted, lineHeight: 18 },
    rowAge: { fontSize: fontSizes.label, color: colors.muted, marginTop: 2 },
    listHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 44,
    },
    listHeadText: { fontSize: fontSizes.small, color: colors.muted },
    markAll: { minHeight: 44, justifyContent: "center" },
    markAllText: { color: colors.jade, fontWeight: "600", fontSize: fontSizes.body },
    actionError: { fontSize: fontSizes.small, color: colors.danger },
    prefLink: { minHeight: 44, alignItems: "center", justifyContent: "center" },
    prefLinkText: { color: colors.jade, fontWeight: "600", fontSize: fontSizes.body },
  });
