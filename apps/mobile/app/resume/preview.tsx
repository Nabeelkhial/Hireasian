import { DataState } from "@/components/ui/DataState";
import { fetchResumePreviewHtml, userFacingPreviewError } from "@/lib/resume/preview";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { useSessionStore } from "@/stores/session";
import { space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { fontSizes, radii } from "@/lib/theme/type";

export default function ResumePreviewScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      setError("Sign in again to preview your resume.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setHtml(await fetchResumePreviewHtml());
    } catch (e) {
      setHtml(null);
      setError(userFacingPreviewError(e));
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close preview"
          onPress={() => router.back()}
          style={styles.closeBtn}
        >
          <Text style={styles.closeMark}>✕</Text>
        </Pressable>
        <Text style={styles.title}>Resume preview</Text>
        <View style={{ width: 44 }} />
      </View>
      {loading ? (
        <View style={styles.center} accessibilityLabel="Loading preview">
          <ActivityIndicator color={colors.jade} />
        </View>
      ) : null}
      {!loading && error ? (
        <DataState
          kind="error"
          title="Couldn’t load your preview"
          body={error}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : null}
      {!loading && html ? (
        <WebView
          // Static HTML only: no remote navigation, no script execution.
          originWhitelist={["about:blank"]}
          javaScriptEnabled={false}
          source={{ html }}
          style={styles.web}
        />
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
    closeBtn: {
      width: 44,
      height: 44,
      borderRadius: radii.tag,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
      alignItems: "center",
      justifyContent: "center",
    },
    closeMark: { fontSize: fontSizes.lead, color: colors.ink },
    title: { fontSize: fontSizes.lead, fontWeight: "600", color: colors.ink },
    web: { flex: 1 },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
  });
