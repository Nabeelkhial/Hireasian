import { apiGet, apiPatch } from "@/lib/api";
import { colors, radius, space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

/**
 * Assisted apply: candidate presses submit in the employer form.
 * HireAsian never fills CAPTCHAs or runs server-side bots.
 */
export default function AssistedApplyScreen() {
  const { id, applicationId } = useLocalSearchParams<{
    id: string;
    applicationId?: string;
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [applyUrl, setApplyUrl] = useState<string | null>(null);
  const [title, setTitle] = useState("Employer application");
  const [loadStatus, setLoadStatus] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoadStatus("loading");
    try {
      const body = await apiGet<{
        data: { apply_url: string; title: string; company_name: string };
      }>(`/api/v1/jobs/${id}`);
      setApplyUrl(body.data.apply_url);
      setTitle(`${body.data.title} · ${body.data.company_name}`);
      setLoadStatus("ready");
    } catch {
      setLoadStatus("error");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const mark = async (status: "submitted_unconfirmed" | "applied", confirmed?: boolean) => {
    if (!applicationId) {
      router.replace("/(tabs)/applications");
      return;
    }
    setBusy(true);
    try {
      await apiPatch(`/api/v1/applications/${applicationId}`, {
        status,
        ...(confirmed ? { confirmed: true } : {}),
      });
      router.replace("/(tabs)/applications");
    } catch (e) {
      Alert.alert("Couldn’t update", e instanceof Error ? e.message : "Try again");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => router.replace("/(tabs)/applications")}
          style={styles.closeBtn}
        >
          <Text style={styles.closeMark}>✕</Text>
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <View style={styles.banner}>
        <Text style={styles.bannerText}>
          You submit on the employer site. We never solve CAPTCHAs or auto-fill without you.
        </Text>
      </View>

      {loadStatus === "loading" ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.jade} />
        </View>
      ) : null}

      {loadStatus === "error" ? (
        <View style={styles.center}>
          <Text style={styles.stateTitle}>Couldn’t open apply page</Text>
          <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {loadStatus === "ready" && applyUrl ? (
        <WebView
          source={{ uri: applyUrl }}
          style={styles.webview}
          startInLoadingState
          renderLoading={() => (
            <View style={styles.webviewLoading}>
              <ActivityIndicator color={colors.jade} />
            </View>
          )}
        />
      ) : null}

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        <Pressable
          accessibilityRole="button"
          disabled={busy || !applicationId}
          onPress={() => void mark("submitted_unconfirmed")}
          style={[styles.primary, busy && styles.primaryOff]}
        >
          <Text style={styles.primaryText}>
            {busy ? "Saving…" : "I submitted the form"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy || !applicationId}
          onPress={() => void mark("applied", true)}
          style={styles.secondary}
        >
          <Text style={styles.secondaryText}>Confirm Applied now</Text>
        </Pressable>
        <Text style={styles.legal}>
          Applied is only set when you confirm. Prefer “I submitted” if you’re unsure the form went through.
        </Text>
      </View>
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
    gap: 12,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  closeMark: { fontSize: 16, color: colors.ink },
  headerTitle: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.ink },
  banner: {
    marginHorizontal: parseInt(space.screenX, 10),
    marginBottom: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors["tint-amber"],
  },
  bannerText: { fontSize: 13, lineHeight: 19, color: colors["on-tint-amber"] },
  webview: { flex: 1, backgroundColor: colors.surface },
  webviewLoading: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paper,
  },
  footer: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
    gap: 8,
  },
  primary: {
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryOff: { opacity: 0.6 },
  primaryText: { color: colors.surface, fontWeight: "600", fontSize: 16 },
  secondary: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  secondaryText: { fontSize: 15, fontWeight: "600", color: colors.ink },
  legal: { fontSize: 12, color: colors.muted, textAlign: "center", lineHeight: 18 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  stateTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 18,
    fontWeight: "600",
    color: colors.ink,
  },
  retry: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.ink,
    justifyContent: "center",
  },
  retryText: { color: colors.surface, fontWeight: "600" },
});
