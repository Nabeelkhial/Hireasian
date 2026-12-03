import { EnterUp } from "@/components/job/EnterUp";
import {
  barWidth,
  createMockSession,
  submitMockAnswer,
  userFacingInterviewError,
  type MockSession,
  type StarEvaluation,
} from "@/lib/interview/prep";
import { apiGet } from "@/lib/api";
import { useSessionStore } from "@/stores/session";
import { colors, radius, space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function MockInterviewScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { jobId } = useLocalSearchParams<{ jobId?: string }>();
  const accessToken = useSessionStore((s) => s.accessToken);
  const canPrepare = useSessionStore((s) => s.candidate?.can_prepare);

  const [session, setSession] = useState<MockSession | null>(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<StarEvaluation | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error" | "done">("loading");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const start = useCallback(async () => {
    if (!accessToken) {
      router.replace("/welcome");
      return;
    }
    if (!canPrepare) {
      router.replace("/paywall");
      return;
    }
    setStatus("loading");
    setError(null);
    try {
      let jid = jobId;
      if (!jid) {
        const recs = await apiGet<{ data: { id?: string; job_id?: string }[] }>(
          "/api/v1/recommendations?mode=best&limit=1",
        );
        jid = recs.data?.[0]?.job_id || recs.data?.[0]?.id;
      }
      if (!jid) {
        setError("Open a job first, or add skills so we can pick a practice role.");
        setStatus("error");
        return;
      }
      const s = await createMockSession(jid);
      setSession(s);
      setFeedback(null);
      setAnswer("");
      setStatus(s.status === "completed" ? "done" : "ready");
    } catch (e) {
      const msg = userFacingInterviewError(e);
      if (msg.toLowerCase().includes("subscribe")) {
        router.replace("/paywall");
        return;
      }
      setError(msg);
      setStatus("error");
    }
  }, [accessToken, canPrepare, jobId, router]);

  useEffect(() => {
    void start();
  }, [start]);

  const progress = useMemo(() => {
    if (!session?.question_count) return 0;
    return Math.min(1, (session.current_index + (session.status === "completed" ? 1 : 0)) / session.question_count);
  }, [session]);

  const onSubmit = async () => {
    if (!session?.current_question || !answer.trim() || busy) return;
    setBusy(true);
    try {
      const next = await submitMockAnswer(
        session.session_id,
        session.current_question.question_id,
        answer.trim(),
      );
      setSession(next);
      setFeedback(next.last_evaluation || null);
      setAnswer("");
      if (next.status === "completed") setStatus("done");
    } catch (e) {
      Alert.alert("Couldn’t score answer", userFacingInterviewError(e));
    } finally {
      setBusy(false);
    }
  };

  const qIndex = (session?.current_index ?? 0) + 1;
  const qTotal = session?.question_count ?? 0;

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
        <Text style={styles.headerTitle}>Mock interview</Text>
        <View style={{ width: 44 }} />
      </View>

      {status === "loading" ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.jade} />
        </View>
      ) : null}

      {status === "error" ? (
        <View style={styles.center}>
          <Text style={styles.stateTitle}>Couldn’t start practice</Text>
          <Text style={styles.stateBody}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={() => void start()} style={styles.primary}>
            <Text style={styles.primaryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {(status === "ready" || status === "done") && session ? (
        <>
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <EnterUp style={styles.promptCard}>
              <View style={styles.promptMeta}>
                <Text style={styles.promptMetaText}>
                  {status === "done"
                    ? "Complete"
                    : `Question ${qIndex} of ${qTotal}`}
                </Text>
                <Text style={styles.promptMetaText}>
                  {(session.company_name || "Practice") +
                    (session.job_title ? ` · ${session.job_title}` : "")}
                </Text>
              </View>
              <Text style={styles.promptText}>
                {status === "done"
                  ? "You finished this practice set."
                  : session.current_question?.text || "—"}
              </Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
              </View>
            </EnterUp>

            {status === "ready" ? (
              <EnterUp delayMs={70} style={styles.answerBlock}>
                <Text style={styles.hint}>
                  Text practice in this build — voice recording ships later. Use confirmed resume
                  facts only; we flag unsupported employers and numbers.
                </Text>
                <TextInput
                  accessibilityLabel="Your answer"
                  value={answer}
                  onChangeText={setAnswer}
                  placeholder="Type your STAR answer…"
                  multiline
                  style={styles.input}
                  textAlignVertical="top"
                />
              </EnterUp>
            ) : null}

            {feedback ? (
              <EnterUp delayMs={100} style={styles.feedbackBlock}>
                <Text style={styles.sectionLabel}>Feedback on your last answer</Text>
                <View style={styles.feedbackCard}>
                  {(
                    [
                      ["Structure", feedback.dimensions?.structure],
                      ["Specific numbers", feedback.dimensions?.specific_numbers],
                      ["Length", feedback.dimensions?.length],
                    ] as const
                  ).map(([label, dim]) => (
                    <View key={label} style={styles.barRow}>
                      <View style={styles.barHead}>
                        <Text style={styles.barLabel}>{label}</Text>
                        <Text style={styles.barNote}>{dim?.label || "—"}</Text>
                      </View>
                      <View style={styles.barTrack}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: barWidth(dim?.score),
                              backgroundColor:
                                (dim?.score ?? 0) >= 0.7 ? colors.jade : colors.danger,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                  {(feedback.flags?.length ?? 0) > 0 ? (
                    <Text style={styles.flags}>{feedback.flags!.slice(0, 3).join(" · ")}</Text>
                  ) : null}
                </View>
              </EnterUp>
            ) : null}

            <View style={styles.disclaimer}>
              <Text style={styles.disclaimerText}>
                Practice feedback only. It does not predict how a real interviewer will score you.
              </Text>
            </View>
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.back()}
              style={styles.secondary}
            >
              <Text style={styles.secondaryText}>End</Text>
            </Pressable>
            {status === "ready" ? (
              <Pressable
                accessibilityRole="button"
                disabled={busy || !answer.trim()}
                onPress={() => void onSubmit()}
                style={[styles.primary, (!answer.trim() || busy) && styles.primaryDisabled]}
              >
                <Text style={styles.primaryText}>{busy ? "Scoring…" : "Next question"}</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => void start()}
                style={styles.primary}
              >
                <Text style={styles.primaryText}>Practice again</Text>
              </Pressable>
            )}
          </View>
        </>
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
  headerTitle: { fontSize: 16, fontWeight: "600", color: colors.ink },
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 16,
    paddingBottom: 24,
    gap: 24,
  },
  promptCard: {
    borderRadius: 20,
    backgroundColor: colors.ink,
    padding: 24,
    gap: 16,
    flexShrink: 0,
  },
  promptMeta: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  promptMetaText: { fontSize: 13, color: colors.muted },
  promptText: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "600",
    color: colors.paper,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: "#2A2F35",
    overflow: "hidden",
  },
  progressFill: { height: "100%", backgroundColor: colors.jade },
  answerBlock: { gap: 12, flexShrink: 0 },
  hint: { fontSize: 13, lineHeight: 19, color: colors.muted },
  input: {
    minHeight: 140,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: 16,
    fontSize: 15,
    color: colors.ink,
  },
  feedbackBlock: { gap: 12, flexShrink: 0 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.muted,
  },
  feedbackCard: {
    borderRadius: 20,
    backgroundColor: colors.surface,
    padding: 20,
    gap: 16,
  },
  barRow: { gap: 6 },
  barHead: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  barLabel: { fontSize: 14, color: colors.ink },
  barNote: { fontSize: 14, fontWeight: "600", color: colors.ink, textAlign: "right", flex: 1 },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: colors.divider, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 3 },
  flags: { fontSize: 12, lineHeight: 18, color: colors.danger },
  disclaimer: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.line,
    flexShrink: 0,
  },
  disclaimerText: { fontSize: 13, lineHeight: 20, color: colors.muted },
  footer: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    flexDirection: "row",
    gap: 12,
    backgroundColor: colors.paper,
  },
  secondary: {
    flex: 1,
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { fontWeight: "600", fontSize: 15, color: colors.ink },
  primary: {
    flex: 1,
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryDisabled: { opacity: 0.45 },
  primaryText: { fontWeight: "600", fontSize: 16, color: colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  stateTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 20,
    fontWeight: "600",
    color: colors.ink,
  },
  stateBody: { fontSize: 14, color: colors.muted, textAlign: "center" },
});
