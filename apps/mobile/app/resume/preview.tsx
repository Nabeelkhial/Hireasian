import { API_URL } from "@/lib/api";
import { useSessionStore } from "@/stores/session";
import { colors, space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

export default function ResumePreviewScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      if (!accessToken) {
        setError("Sign in required");
        return;
      }
      try {
        const res = await fetch(`${API_URL}/api/v1/resumes/me/preview`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setHtml(await res.text());
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn’t load preview");
      }
    })();
  }, [accessToken]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.closeBtn}
        >
          <Text style={styles.closeMark}>✕</Text>
        </Pressable>
        <Text style={styles.title}>Resume preview</Text>
        <View style={{ width: 44 }} />
      </View>
      {!html && !error ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.jade} />
        </View>
      ) : null}
      {error ? (
        <View style={styles.center}>
          <Text style={styles.error}>{error}</Text>
        </View>
      ) : null}
      {html ? <WebView originWhitelist={["*"]} source={{ html }} style={styles.web} /> : null}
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
  title: { fontSize: 16, fontWeight: "600", color: colors.ink },
  web: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  error: { color: colors.danger, fontSize: 14 },
});
