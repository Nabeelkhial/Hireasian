import { Button } from "@/components/ui/Button";
import {
  approveJobResumeVersion,
  createJobResumeDraft,
  decideTailorSuggestion,
  exportPath,
  userFacingTailorError,
  type JobResumeVersion,
  type TailorSuggestion,
} from "@/lib/jobs/resumeTailoring";
import { API_URL } from "@/lib/api";
import { getAccessToken, useSessionStore } from "@/stores/session";
import { colors, fontSize, radius, space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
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

function SuggestionCard({
  suggestion,
  busy,
  onDecide,
}: {
  suggestion: TailorSuggestion;
  busy: boolean;
  onDecide: (decision: "accept" | "reject" | "edit", edited?: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(
    suggestion.proposed_text || suggestion.original_text || "",
  );
  const decided = suggestion.status && suggestion.status !== "pending";

  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>{suggestion.title || "Suggestion"}</Text>
      {suggestion.why ? <Text style={styles.muted}>{suggestion.why}</Text> : null}

      <Text style={styles.compareLabel}>Original</Text>
      <Text style={styles.compareBody}>
        {suggestion.original_text?.trim() ? suggestion.original_text : "(empty)"}
      </Text>
      <Text style={styles.compareLabel}>Suggested</Text>
      <Text style={styles.compareBody}>
        {suggestion.requires_input
          ? suggestion.input_prompt || "Write your own text from real experience."
          : suggestion.proposed_text || "(needs your input)"}
      </Text>

      {decided ? (
        <Text style={styles.info}>
          Your decision: {suggestion.candidate_decision || suggestion.status}
          {suggestion.final_text ? ` — “${suggestion.final_text.slice(0, 120)}”` : ""}
        </Text>
      ) : (
        <>
          {editing || suggestion.requires_input ? (
            <TextInput
              accessibilityLabel="Edit suggestion text"
              value={draft}
              onChangeText={setDraft}
              multiline
              style={styles.input}
              placeholder={suggestion.input_prompt || "Your revised text"}
              placeholderTextColor={colors.muted}
            />
          ) : null}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Accept ${suggestion.title}`}
              disabled={busy}
              onPress={() => {
                if (suggestion.requires_input || editing) {
                  onDecide("edit", draft);
                } else {
                  onDecide("accept");
                }
              }}
              style={[styles.actionBtn, styles.confirmBtn]}
            >
              {busy ? (
                <ActivityIndicator color={colors.jade} />
              ) : (
                <Text style={styles.confirmLabel}>
                  {suggestion.requires_input || editing ? "Save edit" : "Accept"}
                </Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Reject ${suggestion.title}`}
              disabled={busy}
              onPress={() => onDecide("reject")}
              style={[styles.actionBtn, styles.rejectBtn]}
            >
              <Text style={styles.rejectLabel}>Reject</Text>
            </Pressable>
          </View>
          {!suggestion.requires_input && !editing ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setDraft(suggestion.proposed_text || suggestion.original_text || "");
                setEditing(true);
              }}
              style={styles.linkBtn}
            >
              <Text style={styles.link}>Edit before accepting</Text>
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}

export default function JobResumeTailorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [version, setVersion] = useState<JobResumeVersion | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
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
    try {
      const data = await decideTailorSuggestion(
        id,
        version.version_id,
        suggestionId,
        decision,
        edited,
      );
      setVersion(data);
      setInfo(
        decision === "reject"
          ? "Rejected — this version and your master resume stay unchanged for that suggestion."
          : "Saved on this job-specific version only. Master resume unchanged.",
      );
    } catch (e) {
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

  const pending = (version?.suggestions || []).filter((s) => s.status === "pending");
  const decided = (version?.suggestions || []).filter((s) => s.status !== "pending");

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
        <View style={styles.center}>
          <Text style={styles.stateTitle}>{error}</Text>
          <Button label="Try again" onPress={() => void load()} />
        </View>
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
              </Text>
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}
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
              />
            ))}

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

const styles = StyleSheet.create({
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
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  backMark: { fontSize: 28, color: colors.ink, marginTop: -2 },
  headerTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 17,
    fontWeight: "600",
    color: colors.ink,
  },
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingBottom: 180,
    gap: 12,
  },
  lead: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  sectionTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 16,
    fontWeight: "600",
    color: colors.ink,
    marginTop: 8,
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: parseInt(radius.card, 10),
    padding: parseInt(space.card, 10),
    gap: 6,
    flexShrink: 0,
  },
  panelTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  eyebrow: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.jade,
    letterSpacing: 0.4,
  },
  scoreLine: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: parseInt(fontSize.headline, 10) - 4,
    fontWeight: "700",
    color: colors.ink,
  },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  compareLabel: { fontSize: 12, fontWeight: "600", color: colors.muted, marginTop: 4 },
  compareBody: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  actions: { flexDirection: "row", gap: 8, marginTop: 4 },
  actionBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  confirmBtn: { borderColor: colors.jade, backgroundColor: colors["tint-green"] },
  rejectBtn: { borderColor: colors.line, backgroundColor: colors.paper },
  confirmLabel: { color: colors.jade, fontWeight: "600", fontSize: 14 },
  rejectLabel: { color: colors.ink, fontWeight: "500", fontSize: 14 },
  input: {
    minHeight: 88,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: colors.ink,
    textAlignVertical: "top",
  },
  previewMd: { fontSize: 12, color: colors.ink, lineHeight: 18 },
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
  link: { fontSize: 14, color: colors.jade, fontWeight: "500" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  stateTitle: { fontSize: 16, fontWeight: "600", color: colors.ink, textAlign: "center" },
  error: { fontSize: 13, color: colors.danger },
  info: { fontSize: 13, color: colors.jade },
});
