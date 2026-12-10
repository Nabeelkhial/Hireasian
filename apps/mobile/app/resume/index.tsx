import { userFacingApiError } from "@/lib/apiErrors";
import { humanEnum, joinMeta } from "@/lib/jobs/format";
import { Button } from "@/components/ui/Button";
import { API_URL, apiGet } from "@/lib/api";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import * as WebBrowser from "expo-web-browser";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

type MeResume = {
  resume_status: string;
  resume_source: string;
  resume_template_id: string;
  resume_file_name: string | null;
  resume_ready: boolean;
  markdown_preview: string;
  download_path: string;
  preview_path: string;
  original_download_path: string | null;
};

export default function ResumeManagerScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [data, setData] = useState<MeResume | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      setError("Sign in to manage your resume");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<{ data: MeResume }>("/api/v1/resumes/me");
      setData(res.data);
    } catch (e) {
      setError(userFacingApiError(e, "Couldn’t load resume"));
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const openPreview = async () => {
    if (!accessToken) return;
    await WebBrowser.openBrowserAsync(
      `${API_URL}/api/v1/resumes/me/preview`,
      // Bearer can't be set on openBrowserAsync easily — use download path via fetch later.
    );
  };

  const openDownload = async () => {
    if (!accessToken || !data) return;
    // Open markdown download with token via fetch + share is heavy; use in-app preview HTML fetch.
    try {
      const res = await fetch(`${API_URL}${data.preview_path}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const html = await res.text();
      // Write-less: open data URI is unsupported on RN; show preview screen route instead.
      router.push("/resume/preview");
      void html;
    } catch {
      router.push("/resume/preview");
    }
  };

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
        <Text style={styles.headerTitle}>Resumes</Text>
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

      {!loading && !error && data ? (
        <>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>Your resumes</Text>
            <Text style={styles.sub}>
              Tailored versions only reorder and trim what is on your profile. They never add new claims.
            </Text>

            <View style={styles.card}>
              <View style={styles.row}>
                <View style={styles.rowCopy}>
                  <Text style={styles.rowTitle}>
                    {data.resume_ready ? "Master resume" : "Resume draft"}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {joinMeta(
                      data.resume_source === "upload"
                        ? data.resume_file_name || "Uploaded file"
                        : data.resume_template_id
                          ? `Template · ${humanEnum(data.resume_template_id)}`
                          : "Not started",
                      humanEnum(data.resume_status),
                    )}
                  </Text>
                </View>
                <Text style={styles.badge}>
                  {data.resume_source === "upload" ? "Source" : "Template"}
                </Text>
              </View>
            </View>

            {!data.resume_ready ? (
              <Text style={styles.warn}>
                A ready resume is required before you can prepare applications.
              </Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open resume insights"
              onPress={() => router.push("/resume/intelligence")}
              style={styles.insightsCard}
            >
              <Text style={styles.insightsKicker}>Resume insights</Text>
              <Text style={styles.insightsTitle}>Resume Quality & skill evidence</Text>
              <Text style={styles.insightsBody}>
                See document quality, demonstrated vs claimed skills, and review anything that looks wrong.
                Analysis uses your confirmed facts — it does not judge your worth.
              </Text>
            </Pressable>
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            {data.resume_ready ? (
              <>
                <Button
                  label="Resume insights"
                  variant="jade"
                  onPress={() => router.push("/resume/intelligence")}
                />
                <Button label="View / download PDF" variant="secondary" onPress={() => void openDownload()} />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void openPreview()}
                  style={styles.secondary}
                >
                  <Text style={styles.secondaryText}>Open HTML preview</Text>
                </Pressable>
              </>
            ) : (
              <Button
                label="Resume insights"
                variant="secondary"
                onPress={() => router.push("/resume/intelligence")}
              />
            )}
            <Button
              label={!data.resume_ready && data.resume_status === "draft" ? "Review and confirm" : "Upload a new resume"}
              variant={data.resume_ready ? "secondary" : "primary"}
              onPress={() => router.push("/resume/review")}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/resume/templates")}
              style={styles.secondary}
            >
              <Text style={styles.secondaryText}>Rebuild from a template</Text>
            </Pressable>
          </View>
        </>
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
  headerTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: colors.ink },
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingBottom: 24,
    gap: 12,
  },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.title,
    color: colors.ink,
  },
  sub: { fontSize: fontSizes.body, lineHeight: 23, color: colors.muted },
  card: {
    marginTop: 8,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  row: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  rowMeta: { fontSize: fontSizes.small, color: colors.muted, lineHeight: 18 },
  badge: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.tag,
    backgroundColor: colors.ink,
    color: colors.surface,
    overflow: "hidden",
  },
  warn: { fontSize: fontSizes.small, color: colors.danger, lineHeight: 19 },
  insightsCard: {
    marginTop: 8,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 6,
    minHeight: 44,
  },
  insightsKicker: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    color: colors.jade,
  },
  insightsTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: colors.ink },
  insightsBody: { fontSize: fontSizes.small, lineHeight: 19, color: colors.muted },
  footer: {
    paddingHorizontal: parseInt(space.screenX, 10),
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 16,
  },
  secondary: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  secondaryText: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  stateTitle: { fontSize: fontSizes.lead, color: colors.ink, textAlign: "center" },
});
