import { SuggestionCard } from "@/components/job/SuggestionCard";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import {
  approveJobResumeVersion,
  createJobResumeDraft,
  decideTailorSuggestion,
  exportPath,
  muteTailorSuggestion,
  unmuteTailorSuggestion,
  userFacingTailorError,
  type JobResumeVersion,
  type TailorSuggestion,
} from "@/lib/jobs/resumeTailoring";
import { API_URL } from "@/lib/api";
import { getAccessToken, useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

export default function JobResumeTailorScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { id, focus } = useLocalSearchParams<{ id: string; focus?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [version, setVersion] = useState<JobResumeVersion | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [showMuted, setShowMuted] = useState(false);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (!id || !accessToken) {
      setLoading(false);
      setError("Sign in to tailor your resume for this job.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await createJobResumeDraft(id);
      setVersion(data);
    } catch (e) {
      setError(userFacingTailorError(e));
    } finally {
      setLoading(false);
    }
  }, [id, accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const onDecide = async (
    suggestionId: string,
    decision: "accept" | "reject" | "edit",
    edited?: string,
  ) => {
    if (!id || !version || inFlight.current) return;
    inFlight.current = true;
    setBusyId(suggestionId);
    setError(null);
    setSaveState("saving");
    try {
      const data = await decideTailorSuggestion(
        id,
        version.version_id,
        suggestionId,
        decision,
        edited,
      );
      setVersion(data);
      setSaveState("saved");
      setInfo(
        decision === "reject"
          ? "Rejected — this version and your master resume stay unchanged for that suggestion."
          : "Saved on this job-specific version only. Master resume unchanged.",
      );
    } catch (e) {
      setSaveState("failed");
      setError(userFacingTailorError(e));
    } finally {
      setBusyId(null);
      inFlight.current = false;
    }
  };

  const onMute = async (suggestionId: string, mute: boolean) => {
    if (!id || !version || inFlight.current) return;
    inFlight.current = true;
    setBusyId(suggestionId);
    setError(null);
    setSaveState("saving");
    try {
      const data = mute
        ? await muteTailorSuggestion(id, version.version_id, suggestionId)
        : await unmuteTailorSuggestion(id, version.version_id, suggestionId);
      setVersion(data);
      setSaveState("saved");
      setInfo(
        mute
          ? "Muted — hidden from this list only. Nothing on your resume changed."
          : "Showing that suggestion again.",
      );
    } catch (e) {
      setSaveState("failed");
      setError(userFacingTailorError(e));
    } finally {
      setBusyId(null);
      inFlight.current = false;
    }
  };

  const onApprove = async () => {
    if (!id || !version || inFlight.current) return;
    inFlight.current = true;
    setApproving(true);
    setError(null);
    try {
      const data = await approveJobResumeVersion(id, version.version_id);
      setVersion(data);
      setInfo("Approved for this job. You can attach it when preparing an application.");
    } catch (e) {
      setError(userFacingTailorError(e));
    } finally {
      setApproving(false);
      inFlight.current = false;
    }
  };

  const openExport = async (format: "pdf" | "md") => {
    if (!id || !version) return;
    const token = getAccessToken();
    const path = exportPath(id, version.version_id, format);
    // Browser / Expo Linking — auth via query is not used; open preview HTML which is cookie-less.
    // For PDF, open authenticated URL only works in native WebView contexts; surface path for now.
    const url = `${API_URL}${path}`;
    try {
      await Linking.openURL(url);
    } catch {
      setInfo(`Export: ${url}${token ? " (signed in on API)" : ""}`);
    }
  };

  const allSuggestions: TailorSuggestion[] = version?.suggestions || [];
  const focusKey = (focus ?? "").trim();
  const pending = (
    version?.pending_suggestions ??
    allSuggestions.filter((s) => s.status === "pending" && !s.muted)
  )
    .slice()
    .sort((a, b) => {
      if (!focusKey) return 0;
      const fa = a.requirement_id === focusKey ? 0 : 1;
      const fb = b.requirement_id === focusKey ? 0 : 1;
      return fa - fb;
    });
  const mutedList =
    version?.muted_suggestions ??
    allSuggestions.filter((s) => s.status === "pending" && s.muted);
  const decided = allSuggestions.filter((s) => s.status !== "pending");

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
        <Text style={styles.headerTitle}>Tailor for this job</Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.jade} />
          <Text style={styles.muted}>Building a job-specific draft…</Text>
        </View>
      ) : null}

      {!loading && error && !version ? (
        <DataState
          kind="error"
          title="Couldn’t build your tailored draft"
          body={error}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : null}

      {!loading && version ? (
        <>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.lead}>
              Suggestions reorder or rephrase what is already on your resume. Nothing invents jobs,
              metrics, or certifications. Your master resume is never overwritten automatically.
            </Text>

            <View style={styles.panel}>
              <Text style={styles.eyebrow}>VERSION</Text>
              <Text style={styles.scoreLine}>{version.status === "approved" ? "Approved" : "Draft"}</Text>
              <Text style={styles.muted}>
                Engine {version.tailoring_engine_version || "tailor-1.0.0"} ·{" "}
                {pending.length} pending · {decided.length} decided
                {mutedList.length ? ` · ${mutedList.length} muted` : ""}
              </Text>
              {saveState !== "idle" ? (
                <Text
                  style={saveState === "failed" ? styles.error : styles.info}
                  accessibilityLiveRegion="polite"
                >
                  {saveState === "saving"
                    ? "Saving to this version…"
                    : saveState === "saved"
                      ? "Saved to this version"
                      : "Couldn’t save — try again"}
                </Text>
              ) : null}
            </View>

            {error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
            {info ? <Text style={styles.info}>{info}</Text> : null}

            <Text style={styles.sectionTitle}>Suggestions</Text>
            {pending.length === 0 && decided.length === 0 ? (
              <Text style={styles.muted}>
                No suggestions for this draft. Your resume already aligns well, or add facts first.
              </Text>
            ) : null}
            {pending.map((s) => (
              <SuggestionCard
                key={s.suggestion_id}
                suggestion={s}
                busy={busyId === s.suggestion_id}
                onDecide={(d, edited) => void onDecide(s.suggestion_id, d, edited)}
                onMute={() => void onMute(s.suggestion_id, true)}
              />
            ))}

            {mutedList.length > 0 ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showMuted }}
                  onPress={() => setShowMuted((v) => !v)}
                  style={styles.linkBtn}
                >
                  <Text style={styles.link}>
                    {showMuted ? "Hide" : "Show"} muted suggestions ({mutedList.length})
                  </Text>
                </Pressable>
                {showMuted
                  ? mutedList.map((s) => (
                      <SuggestionCard
                        key={s.suggestion_id}
                        suggestion={s}
                        busy={busyId === s.suggestion_id}
                        onDecide={(d, edited) => void onDecide(s.suggestion_id, d, edited)}
                        onUnmute={() => void onMute(s.suggestion_id, false)}
                      />
                    ))
                  : null}
              </>
            ) : null}

            {decided.length > 0 ? (
              <>
                <Text style={styles.sectionTitle}>Decided</Text>
                {decided.map((s) => (
                  <SuggestionCard
                    key={s.suggestion_id}
                    suggestion={s}
                    busy={false}
                    onDecide={() => undefined}
                  />
                ))}
              </>
            ) : null}

            {version.markdown ? (
              <View style={styles.panel}>
                <Text style={styles.panelTitle}>Preview (markdown)</Text>
                <Text style={styles.previewMd}>{version.markdown.slice(0, 2500)}</Text>
              </View>
            ) : null}

            <View style={{ height: 24 }} />
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            {version.status !== "approved" ? (
              <Button
                label={approving ? "Approving…" : "Approve this version"}
                loading={approving}
                disabled={approving || Boolean(busyId)}
                onPress={() => void onApprove()}
              />
            ) : (
              <Text style={[styles.info, { textAlign: "center" }]}>
                Approved — attach it from application preview when you apply.
              </Text>
            )}
            <View style={styles.footerRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Export PDF"
                onPress={() => void openExport("pdf")}
                style={styles.linkBtn}
              >
                <Text style={styles.link}>Export PDF</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open resume analysis"
                onPress={() =>
                  router.push({ pathname: "/job/resume-analysis/[id]", params: { id: id! } })
                }
                style={styles.linkBtn}
              >
                <Text style={styles.link}>Resume analysis</Text>
              </Pressable>
            </View>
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: parseInt(space.screenX, 10),
    marginBottom: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.tag,
    backgroundColor: colors.surface,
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
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingBottom: 180,
    gap: 12,
  },
  lead: { fontSize: fontSizes.body, color: colors.muted, lineHeight: 20 },
  sectionTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.lead,
    fontWeight: "600",
    color: colors.ink,
    marginTop: 8,
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: parseInt(space.card, 10),
    gap: 6,
    flexShrink: 0,
  },
  panelTitle: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  eyebrow: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    color: colors.jade,
    letterSpacing: 0.4,
  },
  scoreLine: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: fontSizes.headline - 4,
    fontWeight: "700",
    color: colors.ink,
  },
  muted: { fontSize: fontSizes.small, color: colors.muted, lineHeight: 18 },
  compareLabel: { fontSize: fontSizes.label, fontWeight: "600", color: colors.muted, marginTop: 4 },
  compareBody: { fontSize: fontSizes.body, color: colors.ink, lineHeight: 20 },
  actions: { flexDirection: "row", gap: 8, marginTop: 4 },
  actionBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: radii.button,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  confirmBtn: { borderColor: colors.jade, backgroundColor: colors["tint-green"] },
  rejectBtn: { borderColor: colors.line, backgroundColor: colors.paper },
  confirmLabel: { color: colors.jade, fontWeight: "600", fontSize: fontSizes.body },
  rejectLabel: { color: colors.ink, fontWeight: "500", fontSize: fontSizes.body },
  input: {
    minHeight: 88,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.button,
    padding: 12,
    fontSize: fontSizes.body,
    color: colors.ink,
    textAlignVertical: "top",
  },
  previewMd: { fontSize: fontSizes.label, color: colors.ink, lineHeight: 18 },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 12,
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: 8,
  },
  footerRow: { flexDirection: "row", justifyContent: "space-around" },
  linkBtn: { minHeight: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  link: { fontSize: fontSizes.body, color: colors.jade, fontWeight: "500" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  stateTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: colors.ink, textAlign: "center" },
  error: { fontSize: fontSizes.small, color: colors.danger },
  info: { fontSize: fontSizes.small, color: colors.jade },
});
