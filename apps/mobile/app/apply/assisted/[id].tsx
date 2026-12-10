import { userFacingApiError } from "@/lib/apiErrors";
import { apiGet, apiPatch, apiPut } from "@/lib/api";
import {
  assignmentsNeedingInput,
  assignmentsReadyToFill,
  buildFillFieldsScript,
  buildScanFieldsScript,
  matchFields,
  type AutofillContext,
  type FieldAssignment,
  type FillResultMessage,
  type ScanResultMessage,
} from "@/lib/autofill";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { fontSizes, radii } from "@/lib/theme/type";

/**
 * Assisted apply: local on-device fill only.
 * Never reads ATS cookies; never clicks Submit; Applied only after human confirm.
 */
export default function AssistedApplyScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reduceMotion = useReducedMotion();
  const { id, applicationId } = useLocalSearchParams<{
    id: string;
    applicationId?: string;
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const webRef = useRef<WebView | null>(null);

  const [applyUrl, setApplyUrl] = useState<string | null>(null);
  const [title, setTitle] = useState("Employer application");
  const [loadStatus, setLoadStatus] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState(false);
  const [ctx, setCtx] = useState<AutofillContext | null>(null);
  const [ctxError, setCtxError] = useState(false);
  const [statusPill, setStatusPill] = useState("Ready when you are");
  const [fillableCount, setFillableCount] = useState(0);
  const [pendingQuestions, setPendingQuestions] = useState<FieldAssignment[]>([]);
  const [captchaNote, setCaptchaNote] = useState(false);
  const [confirmHint, setConfirmHint] = useState(false);
  const [questionsOpen, setQuestionsOpen] = useState(false);
  const [factsOpen, setFactsOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});
  const [toolbarExpanded, setToolbarExpanded] = useState(true);
  const pendingScanRef = useRef<((msg: ScanResultMessage) => void) | null>(null);
  const pendingFillRef = useRef<((msg: FillResultMessage) => void) | null>(null);

  const expand = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) {
      expand.value = toolbarExpanded ? 1 : 0;
      return;
    }
    expand.value = toolbarExpanded
      ? withSpring(1, { damping: 18, stiffness: 180 })
      : withTiming(0, { duration: 160 });
  }, [toolbarExpanded, reduceMotion, expand]);

  const toolbarAnim = useAnimatedStyle(() => ({
    opacity: reduceMotion ? (toolbarExpanded ? 1 : 0.85) : 0.55 + expand.value * 0.45,
    maxHeight: 56 + expand.value * 200,
  }));

  const loadJob = useCallback(async () => {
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

  const loadContext = useCallback(async () => {
    if (!id) return;
    setCtxError(false);
    try {
      const body = await apiGet<{ data: AutofillContext }>(
        `/api/v1/candidate/applications/autofill-context/${id}`,
      );
      setCtx(body.data);
    } catch {
      setCtxError(true);
      setCtx(null);
    }
  }, [id]);

  useEffect(() => {
    void loadJob();
    void loadContext();
  }, [loadJob, loadContext]);

  const inject = useCallback((script: string) => {
    webRef.current?.injectJavaScript(script);
  }, []);

  const onMessage = useCallback((event: WebViewMessageEvent) => {
    try {
      const raw = JSON.parse(event.nativeEvent.data) as
        | ScanResultMessage
        | FillResultMessage
        | { type: string };
      if (raw.type === "SCAN_FIELDS_RESULT") {
        pendingScanRef.current?.(raw as ScanResultMessage);
        pendingScanRef.current = null;
      } else if (raw.type === "FILL_FIELDS_RESULT") {
        pendingFillRef.current?.(raw as FillResultMessage);
        pendingFillRef.current = null;
      }
    } catch {
      // Ignore non-JSON page noise
    }
  }, []);

  const scanOnce = useCallback(() => {
    return new Promise<ScanResultMessage>((resolve, reject) => {
      const timer = setTimeout(() => {
        pendingScanRef.current = null;
        reject(new Error("Scan timed out"));
      }, 8000);
      pendingScanRef.current = (msg) => {
        clearTimeout(timer);
        resolve(msg);
      };
      inject(buildScanFieldsScript());
    });
  }, [inject]);

  const fillOnce = useCallback(
    (assignments: FieldAssignment[]) => {
      return new Promise<FillResultMessage>((resolve, reject) => {
        const timer = setTimeout(() => {
          pendingFillRef.current = null;
          reject(new Error("Fill timed out"));
        }, 8000);
        pendingFillRef.current = (msg) => {
          clearTimeout(timer);
          resolve(msg);
        };
        inject(buildFillFieldsScript(assignments));
      });
    },
    [inject],
  );

  const runFillStep = useCallback(async () => {
    if (!ctx) {
      setStatusPill("Autofill unavailable. Retry context");
      return;
    }
    setBusy(true);
    try {
      const scan = await scanOnce();
      setCaptchaNote(!!scan.captchaDetected);
      if (scan.confirmationDetected) setConfirmHint(true);
      const assignments = await matchFields({
        fields: scan.fields || [],
        verifiedFacts: ctx.verified_facts,
        screeningAnswers: ctx.screening_answers || [],
      });
      const ready = assignmentsReadyToFill(assignments);
      const needs = assignmentsNeedingInput(assignments);
      setPendingQuestions(needs);
      // Pre-fill unapproved AI drafts so approving is one tap (keeps anything already typed).
      setDraftAnswers((d) => {
        const next = { ...d };
        for (const q of needs) if (q.aiDraft && !next[q.fieldId]) next[q.fieldId] = q.aiDraft;
        return next;
      });
      if (needs.some((q) => q.aiDraft)) setQuestionsOpen(true);
      setFillableCount(ready.length);
      const fill = await fillOnce(assignments);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setStatusPill(
        `Filled ${fill.filled} fields · ${needs.length || fill.needsInput} need input`,
      );
      if (scan.captchaDetected) {
        setStatusPill((s) => `${s} · Solve CAPTCHA manually`);
      }
    } catch (e) {
      setStatusPill(userFacingApiError(e, "Fill step failed"));
    } finally {
      setBusy(false);
    }
  }, [ctx, fillOnce, scanOnce]);

  // Fill on its own each time a new page of the form loads and your answers are ready: you only
  // solve the CAPTCHA and press Submit. ponytail: keyed on URL, so single-page-app steps that
  // don't navigate (no load event) still use "Fill Step"; add a DOM observer if that's common.
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const autoFilledUrl = useRef<string | null>(null);
  useEffect(() => {
    if (!loadedUrl || !ctx || autoFilledUrl.current === loadedUrl) return;
    autoFilledUrl.current = loadedUrl;
    void runFillStep();
  }, [loadedUrl, ctx, runFillStep]);

  const saveAndFillOne = useCallback(
    async (item: FieldAssignment) => {
      const value = (draftAnswers[item.fieldId] || "").trim();
      if (!value) {
        Alert.alert("Add an answer", "Enter your honest answer before Fill & Save.");
        return;
      }
      setBusy(true);
      try {
        await apiPut("/api/v1/candidate/screening-answers", {
          raw_question_label: item.label,
          answer_value: value,
          answer_type: item.options.length ? "single_select" : "text",
        });
        await loadContext();
        const updated: FieldAssignment = {
          ...item,
          value,
          status: "ready",
        };
        await fillOnce([updated]);
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setPendingQuestions((prev) => prev.filter((p) => p.fieldId !== item.fieldId));
        setStatusPill(`Saved & filled “${item.label.slice(0, 40)}”`);
      } catch (e) {
        Alert.alert("Couldn’t save", userFacingApiError(e, "Try again"));
      } finally {
        setBusy(false);
      }
    },
    [draftAnswers, fillOnce, loadContext],
  );

  const mark = async (
    status: "submitted_unconfirmed" | "applied",
    confirmed?: boolean,
  ) => {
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
      Alert.alert("Couldn’t update", userFacingApiError(e, "Try again"));
    } finally {
      setBusy(false);
    }
  };

  const copyFact = async (label: string, value: string | null | undefined) => {
    if (!value) return;
    await Clipboard.setStringAsync(value);
    void Haptics.selectionAsync();
    setStatusPill(`Copied ${label}`);
  };

  const facts = ctx?.verified_facts;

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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Privacy information"
          onPress={() => setPrivacyOpen(true)}
          style={styles.infoBtn}
        >
          <Text style={styles.infoMark}>i</Text>
        </Pressable>
      </View>

      <View style={styles.banner}>
        <Text style={styles.bannerText}>
          Local on-device fill only. We never read LinkedIn/ATS login cookies and never click
          Submit for you.
        </Text>
      </View>

      {captchaNote ? (
        <View style={styles.captchaBanner}>
          <Text style={styles.captchaText}>
            CAPTCHA detected — solve it yourself in the form, then continue.
          </Text>
        </View>
      ) : null}

      {loadStatus === "loading" ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.jade} />
        </View>
      ) : null}

      {loadStatus === "error" ? (
        <View style={styles.center}>
          <Text style={styles.stateTitle}>Couldn’t open apply page</Text>
          <Pressable accessibilityRole="button" onPress={() => void loadJob()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {loadStatus === "ready" && applyUrl ? (
        <WebView
          // RN WebView typings are incomplete under RN 0.88 + Expo 58.
          ref={webRef as never}
          source={{ uri: applyUrl }}
          style={styles.webview}
          onMessage={onMessage}
          onLoadEnd={(e) => setLoadedUrl(e.nativeEvent.url)}
          startInLoadingState
          javaScriptEnabled
          // ATS session cookies stay in the WebView jar — we never read them.
          sharedCookiesEnabled
          renderLoading={() => (
            <View style={styles.webviewLoading}>
              <ActivityIndicator color={colors.jade} />
            </View>
          )}
        />
      ) : null}

      <Animated.View
        style={[
          styles.toolbar,
          toolbarAnim,
          { paddingBottom: Math.max(insets.bottom, 10) },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={toolbarExpanded ? "Collapse toolbar" : "Expand toolbar"}
          onPress={() => setToolbarExpanded((v) => !v)}
          style={styles.toolbarHandle}
        >
          <Text style={styles.statusPill} numberOfLines={1}>
            {statusPill}
          </Text>
        </Pressable>

        {ctxError ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void loadContext()}
            style={styles.ctxRetry}
          >
            <Text style={styles.ctxRetryText}>Autofill offline · Retry</Text>
          </Pressable>
        ) : null}

        {toolbarExpanded ? (
          <View style={styles.toolbarRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fill step"
              disabled={busy || !ctx}
              onPress={() => void runFillStep()}
              style={[styles.pillPrimary, (busy || !ctx) && styles.pillOff]}
            >
              <Text style={styles.pillPrimaryText}>
                Fill Step{fillableCount > 0 ? ` · ${fillableCount}` : ""}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Questions needing input"
              onPress={() => setQuestionsOpen(true)}
              style={styles.pillSecondary}
            >
              <Text style={styles.pillSecondaryText}>
                Questions ({pendingQuestions.length})
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Resume and facts"
              onPress={() => setFactsOpen(true)}
              style={styles.pillSecondary}
            >
              <Text style={styles.pillSecondaryText}>Resume & Facts</Text>
            </Pressable>
          </View>
        ) : null}

        <View
          style={[
            styles.footerConfirm,
            confirmHint && styles.footerConfirmHot,
          ]}
        >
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
            <Text style={styles.secondaryText}>
              {confirmHint ? "I submitted — Mark Applied" : "Confirm Applied now"}
            </Text>
          </Pressable>
          <Text style={styles.legal}>
            Applied is only set when you confirm. Prefer “I submitted” if you’re unsure.
          </Text>
        </View>
      </Animated.View>

      <Modal visible={questionsOpen} animationType={reduceMotion ? "none" : "slide"} transparent>
        <View style={styles.sheetScrim}>
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Text style={styles.sheetTitle}>Questions on this step</Text>
            <Text style={styles.sheetSub}>
              Answers are saved for future applications. Never invent RTW or salary.
            </Text>
            <ScrollView style={styles.sheetScroll}>
              {pendingQuestions.length === 0 ? (
                <Text style={styles.emptyQ}>No open questions from the last Fill Step.</Text>
              ) : (
                pendingQuestions.map((q) => (
                  <View key={q.fieldId} style={styles.qCard}>
                    <Text style={styles.qLabel}>{q.label}</Text>
                    {q.aiDraft ? (
                      <Text style={styles.qDraftNote}>
                        AI draft from your profile. Check it says only what's true, edit if needed.
                      </Text>
                    ) : null}
                    {q.options.length > 0 ? (
                      <View style={styles.optRow}>
                        {q.options.map((opt) => (
                          <Pressable accessibilityRole="button"
                            key={opt}
                            onPress={() =>
                              setDraftAnswers((d) => ({ ...d, [q.fieldId]: opt }))
                            }
                            style={[
                              styles.optChip,
                              draftAnswers[q.fieldId] === opt && styles.optChipOn,
                            ]}
                          >
                            <Text style={styles.optChipText}>{opt}</Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : (
                      <TextInput
                        value={draftAnswers[q.fieldId] || ""}
                        onChangeText={(t) =>
                          setDraftAnswers((d) => ({ ...d, [q.fieldId]: t }))
                        }
                        multiline={!!q.aiDraft}
                        placeholder="Your honest answer"
                        placeholderTextColor={colors.muted}
                        style={styles.qInput}
                      />
                    )}
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      onPress={() => void saveAndFillOne(q)}
                      style={styles.fillSave}
                    >
                      <Text style={styles.fillSaveText}>
                        {q.aiDraft && draftAnswers[q.fieldId] === q.aiDraft ? "Approve & Fill" : "Fill & Save"}
                      </Text>
                    </Pressable>
                  </View>
                ))
              )}
            </ScrollView>
            <Pressable accessibilityRole="button" onPress={() => setQuestionsOpen(false)} style={styles.sheetClose}>
              <Text style={styles.sheetCloseText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={factsOpen} animationType={reduceMotion ? "none" : "slide"} transparent>
        <View style={styles.sheetScrim}>
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Text style={styles.sheetTitle}>Resume & Facts</Text>
            <Text style={styles.sheetSub}>Copy verified profile facts for manual paste.</Text>
            <ScrollView style={styles.sheetScroll}>
              {(
                [
                  ["Email", facts?.email],
                  ["Phone", facts?.phone],
                  ["LinkedIn", facts?.linkedin_url],
                  ["Portfolio", facts?.portfolio_url],
                  ["Summary", ctx?.tailored_resume?.summary_snippet],
                ] as Array<[string, string | null | undefined]>
              ).map(([label, value]) => (
                <Pressable accessibilityRole="button"
                  key={label}
                  disabled={!value}
                  onPress={() => void copyFact(label, value)}
                  style={[styles.copyChip, !value && styles.copyChipOff]}
                >
                  <Text style={styles.copyChipLabel}>{label}</Text>
                  <Text style={styles.copyChipValue} numberOfLines={2}>
                    {value || "Not on file"}
                  </Text>
                </Pressable>
              ))}
              {ctx?.tailored_resume ? (
                <Text style={styles.tailorNote}>
                  Tailored resume: {ctx.tailored_resume.label} ({ctx.tailored_resume.status}). Attach
                  via the employer file picker when asked.
                </Text>
              ) : (
                <Text style={styles.tailorNote}>No tailored resume for this job yet.</Text>
              )}
            </ScrollView>
            <Pressable accessibilityRole="button" onPress={() => setFactsOpen(false)} style={styles.sheetClose}>
              <Text style={styles.sheetCloseText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={privacyOpen} animationType={reduceMotion ? "none" : "fade"} transparent>
        <Pressable accessibilityRole="button" style={styles.sheetScrim} onPress={() => setPrivacyOpen(false)}>
          <View style={styles.privacyCard}>
            <Text style={styles.sheetTitle}>Local autofill privacy</Text>
            <Text style={styles.sheetSub}>
              Local on-device fill only. OpenJobClaw never reads your LinkedIn/ATS login cookies and
              never clicks Submit for you. CAPTCHAs stay manual. Applied requires your confirmation.
            </Text>
            <Pressable accessibilityRole="button" onPress={() => setPrivacyOpen(false)} style={styles.sheetClose}>
              <Text style={styles.sheetCloseText}>Got it</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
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
      gap: 12,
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
    infoBtn: {
      width: 44,
      height: 44,
      borderRadius: radii.tag,
      borderWidth: 1,
      borderColor: colors.line,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surface,
    },
    infoMark: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.lead,
      fontWeight: "600",
      color: colors.ink,
    },
    headerTitle: { flex: 1, fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
    banner: {
      marginHorizontal: parseInt(space.screenX, 10),
      marginBottom: 8,
      padding: 12,
      borderRadius: radii.button,
      backgroundColor: colors["tint-amber"],
    },
    bannerText: { fontSize: fontSizes.small, lineHeight: 19, color: colors["on-tint-amber"] },
    captchaBanner: {
      marginHorizontal: parseInt(space.screenX, 10),
      marginBottom: 8,
      padding: 10,
      borderRadius: radii.button,
      backgroundColor: colors["tint-red"],
    },
    captchaText: { fontSize: fontSizes.small, color: colors["on-tint-red"], lineHeight: 18 },
    webview: { flex: 1, backgroundColor: colors.surface },
    webviewLoading: {
      ...StyleSheet.absoluteFill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.paper,
    },
    toolbar: {
      borderTopWidth: 1,
      borderTopColor: colors.line,
      backgroundColor: colors.surface,
      paddingHorizontal: parseInt(space.screenX, 10),
      paddingTop: 8,
      gap: 8,
      overflow: "hidden",
    },
    toolbarHandle: { minHeight: 44, justifyContent: "center" },
    statusPill: { fontSize: fontSizes.small, color: colors.muted, fontWeight: "500" },
    ctxRetry: {
      alignSelf: "flex-start",
      minHeight: 44,
      paddingHorizontal: 12,
      borderRadius: radii.tag,
      borderWidth: 1,
      borderColor: colors.line,
      justifyContent: "center",
    },
    ctxRetryText: { fontSize: fontSizes.small, fontWeight: "600", color: colors.ink },
    toolbarRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    pillPrimary: {
      minHeight: 44,
      paddingHorizontal: 14,
      borderRadius: radii.tag,
      backgroundColor: colors.jade,
      justifyContent: "center",
    },
    pillPrimaryText: { color: colors.surface, fontWeight: "600", fontSize: fontSizes.body },
    pillSecondary: {
      minHeight: 44,
      paddingHorizontal: 14,
      borderRadius: radii.tag,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.paper,
      justifyContent: "center",
    },
    pillSecondaryText: { color: colors.ink, fontWeight: "600", fontSize: fontSizes.body },
    pillOff: { opacity: 0.55 },
    footerConfirm: { gap: 8, paddingTop: 4 },
    footerConfirmHot: {
      borderRadius: radii.button,
      padding: 8,
      backgroundColor: colors["tint-green"],
    },
    primary: {
      height: 56,
      borderRadius: radii.button,
      backgroundColor: colors.jade,
      alignItems: "center",
      justifyContent: "center",
    },
    primaryOff: { opacity: 0.6 },
    primaryText: { color: colors.surface, fontWeight: "600", fontSize: fontSizes.lead },
    secondary: { minHeight: 44, alignItems: "center", justifyContent: "center" },
    secondaryText: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
    legal: { fontSize: fontSizes.label, color: colors.muted, textAlign: "center", lineHeight: 18 },
    center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
    stateTitle: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.heading,
      fontWeight: "600",
      color: colors.ink,
    },
    retry: {
      height: 44,
      paddingHorizontal: 16,
      borderRadius: radii.button,
      backgroundColor: colors.ink,
      justifyContent: "center",
    },
    retryText: { color: colors.surface, fontWeight: "600" },
    sheetScrim: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.45)",
      justifyContent: "flex-end",
    },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      padding: 20,
      maxHeight: "80%",
      gap: 10,
    },
    privacyCard: {
      margin: 24,
      backgroundColor: colors.surface,
      borderRadius: radii.button,
      padding: 20,
      gap: 12,
      alignSelf: "center",
    },
    sheetTitle: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.heading,
      fontWeight: "600",
      color: colors.ink,
    },
    sheetSub: { fontSize: fontSizes.body, lineHeight: 20, color: colors.muted },
    sheetScroll: { maxHeight: 420 },
    emptyQ: { fontSize: fontSizes.body, color: colors.muted, paddingVertical: 12 },
    qCard: {
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: radii.button,
      padding: 12,
      marginBottom: 10,
      gap: 8,
      backgroundColor: colors.paper,
    },
    qLabel: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
    qDraftNote: { fontSize: fontSizes.small, color: colors.muted, marginTop: 4 },
    qInput: {
      minHeight: 44,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: radii.button,
      paddingHorizontal: 12,
      color: colors.ink,
      backgroundColor: colors.surface,
    },
    optRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    optChip: {
      minHeight: 44,
      paddingHorizontal: 12,
      borderRadius: radii.tag,
      borderWidth: 1,
      borderColor: colors.line,
      justifyContent: "center",
    },
    optChipOn: { borderColor: colors.jade, backgroundColor: colors["tint-green"] },
    optChipText: { fontSize: fontSizes.small, color: colors.ink, fontWeight: "500" },
    fillSave: {
      minHeight: 44,
      borderRadius: radii.button,
      backgroundColor: colors.ink,
      alignItems: "center",
      justifyContent: "center",
    },
    fillSaveText: { color: colors.surface, fontWeight: "600" },
    sheetClose: {
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    sheetCloseText: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
    copyChip: {
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: radii.button,
      padding: 12,
      marginBottom: 8,
      backgroundColor: colors.paper,
    },
    copyChipOff: { opacity: 0.5 },
    copyChipLabel: { fontSize: fontSizes.label, color: colors.muted, marginBottom: 4 },
    copyChipValue: { fontSize: fontSizes.body, color: colors.ink, fontWeight: "500" },
    tailorNote: { fontSize: fontSizes.small, color: colors.muted, lineHeight: 19, marginTop: 8 },
  });
