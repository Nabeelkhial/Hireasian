import { BrandLoader } from "@/components/brand/BrandLoader";
import { EnterUp } from "@/components/job/EnterUp";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import {
  barWidth,
  createMockSession,
  submitMockAnswer,
  userFacingInterviewError,
  type MockSession,
  type StarEvaluation,
} from "@/lib/interview/prep";
import { ApiError, apiGet } from "@/lib/api";
import { hapticLight } from "@/lib/haptics";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { useSessionStore } from "@/stores/session";
import { space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

type Status =
  | "loading"
  | "ready"
  | "error"
  | "done"
  | "empty"
  | "signed_out"
  | "gated";

export default function MockInterviewScreen() {
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { jobId } = useLocalSearchParams<{ jobId?: string }>();
  const accessToken = useSessionStore((s) => s.accessToken);
  const canPrepare = useSessionStore((s) => s.candidate?.can_prepare);

  const [session, setSession] = useState<MockSession | null>(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<StarEvaluation | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [noQuestions, setNoQuestions] = useState(false);
  const [busy, setBusy] = useState(false);

  const start = useCallback(async () => {
    if (!accessToken) {
      setStatus("signed_out");
      return;
    }
    // Entitlement gate: never create a session (or show practice UI) without it.
    if (!canPrepare) {
      setStatus("gated");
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
        setStatus("empty");
        return;
      }
      const s = await createMockSession(jid);
      if (!s.question_count) {
        // Never show "Question 1 of 0": no questions is its own empty state.
        setNoQuestions(true);
        setStatus("empty");
        return;
      }
      setNoQuestions(false);
      setSession(s);
      setFeedback(null);
      setAnswer("");
      setStatus(s.status === "completed" ? "done" : "ready");
    } catch (e) {
      const msg = userFacingInterviewError(e);
      if ((e instanceof ApiError && e.status === 402) || msg.toLowerCase().includes("subscribe")) {
        setStatus("gated");
        return;
      }
      setError(msg);
      setStatus("error");
    }
  }, [accessToken, canPrepare, jobId]);

  useEffect(() => {
    void start();
  }, [start]);

  const progress = useMemo(() => {
    if (!session?.question_count) return 0;
    return Math.min(
      1,
      (session.current_index + (session.status === "completed" ? 1 : 0)) / session.question_count,
    );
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
      hapticLight();
      setSession(next);
      setFeedback(next.last_evaluation || null);
      setAnswer("");
      if (next.status === "completed") setStatus("done");
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) {
        setStatus("gated");
        return;
      }
      Alert.alert("Couldn’t score answer", userFacingInterviewError(e));
    } finally {
      setBusy(false);
    }
  };

  const qIndex = (session?.current_index ?? 0) + 1;
  const qTotal = session?.question_count ?? 0;
  const inSession = (status === "ready" || status === "done") && session;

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
          Mock interview
        </Text>
        <View style={{ width: 44 }} />
      </View>

      {status === "loading" ? (
        <BrandLoader variant="screen" label="Preparing your practice set…" />
      ) : null}

      {status === "error" ? (
        <DataState
          kind="error"
          title="Couldn’t start practice"
          body={error || "Something went wrong."}
          actionLabel="Retry"
          onAction={() => void start()}
          secondaryLabel="Back"
          onSecondary={() => router.back()}
        />
      ) : null}

      {status === "empty" ? (
        <DataState
          kind="empty"
          title={noQuestions ? "No practice questions yet" : "Pick a role to practise"}
          body={
            noQuestions
              ? "We couldn't build questions for this role. Try another job from your matches."
              : "Open a job first, or add skills so we can choose a practice role from your best matches."
          }
          actionLabel="Browse jobs"
          onAction={() => router.push("/(tabs)/discover")}
          secondaryLabel="Add skills to your resume"
          onSecondary={() => router.push("/resume")}
        />
      ) : null}

      {status === "signed_out" ? (
        <DataState
          kind="empty"
          title="Sign in to practise"
          body="Mock interviews use your confirmed resume facts, so we need your account first."
          actionLabel="Get started"
          onAction={() => router.push("/welcome")}
          secondaryLabel="Back"
          onSecondary={() => router.back()}
        />
      ) : null}

      {status === "gated" ? (
        <DataState
          kind="empty"
          title="Mock interviews are on Prepare plans"
          body="Your current plan doesn’t include interview practice. Nothing is locked in — see what’s included, or keep browsing and applying as before."
          actionLabel="See plans"
          onAction={() => router.push("/paywall")}
          secondaryLabel="Back"
          onSecondary={() => router.back()}
        />
      ) : null}

      {inSession ? (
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
              <View
                style={styles.progressTrack}
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
              >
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
                  placeholderTextColor={theme.muted}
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
                                (dim?.score ?? 0) >= 0.7 ? theme.jade : theme.danger,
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
            <View style={styles.footerBtn}>
              <Button label="End" variant="secondary" onPress={() => router.back()} />
            </View>
            <View style={styles.footerBtn}>
              {status === "ready" ? (
                <Button
                  label={busy ? "Scoring…" : answer.trim() ? "Next question" : "Add your answer"}
                  variant="jade"
                  disabled={!answer.trim()}
                  loading={busy}
                  onPress={() => void onSubmit()}
                />
              ) : (
                <Button label="Practice again" variant="jade" onPress={() => void start()} />
              )}
            </View>
          </View>
        </>
      ) : null}
    </View>
  );
}

function makeStyles(theme: ThemeColors) {
  const screenX = parseInt(space.screenX, 10);
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.paper },
    header: {
      height: 56,
      paddingHorizontal: screenX,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    backBtn: {
      width: 44,
      height: 44,
      borderRadius: radii.tag,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      alignItems: "center",
      justifyContent: "center",
    },
    backMark: { fontSize: fontSizes.headline, color: theme.ink, marginTop: -2 },
    headerTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: theme.ink },
    scroll: {
      paddingHorizontal: screenX,
      paddingTop: 16,
      paddingBottom: 24,
      gap: 24,
    },
    promptCard: {
      borderRadius: radii.card,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.line,
      padding: 24,
      gap: 16,
      flexShrink: 0,
    },
    promptMeta: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
    promptMetaText: { fontSize: fontSizes.small, color: theme.muted, flexShrink: 1 },
    promptText: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.title,
      lineHeight: 30,
      fontWeight: "600",
      color: theme.ink,
    },
    progressTrack: {
      height: 6,
      borderRadius: radii.tag,
      backgroundColor: theme.line,
      overflow: "hidden",
    },
    progressFill: { height: "100%", backgroundColor: theme.jade },
    answerBlock: { gap: 12, flexShrink: 0 },
    hint: { fontSize: fontSizes.small, lineHeight: 19, color: theme.muted },
    input: {
      minHeight: 140,
      borderRadius: radii.button,
      borderWidth: 1,
      borderColor: theme.line,
      backgroundColor: theme.surface,
      padding: 16,
      fontSize: fontSizes.body,
      color: theme.ink,
    },
    feedbackBlock: { gap: 12, flexShrink: 0 },
    sectionLabel: {
      fontSize: fontSizes.label,
      fontWeight: "600",
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: theme.muted,
    },
    feedbackCard: {
      borderRadius: radii.card,
      backgroundColor: theme.surface,
      padding: 20,
      gap: 16,
    },
    barRow: { gap: 6 },
    barHead: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
    barLabel: { fontSize: fontSizes.body, color: theme.ink },
    barNote: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink, textAlign: "right", flex: 1 },
    barTrack: { height: 6, borderRadius: radii.tag, backgroundColor: theme.divider, overflow: "hidden" },
    barFill: { height: "100%", borderRadius: radii.sm },
    flags: { fontSize: fontSizes.label, lineHeight: 18, color: theme.danger },
    disclaimer: {
      padding: 14,
      borderRadius: radii.button,
      backgroundColor: theme.line,
      flexShrink: 0,
    },
    disclaimerText: { fontSize: fontSizes.small, lineHeight: 20, color: theme.muted },
    footer: {
      paddingHorizontal: screenX,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: theme.divider,
      flexDirection: "row",
      gap: 12,
      backgroundColor: theme.paper,
    },
    footerBtn: { flex: 1 },
  });
}
