import { userFacingApiError } from "@/lib/apiErrors";
import { EnterUp } from "@/components/job/EnterUp";
import { DataState } from "@/components/ui/DataState";
import { ApiError, apiGet, apiPatch, apiPost } from "@/lib/api";
import {
  loadApplyPrep,
  UNAVAILABLE_APPLY_PREP,
  type ApplyPrep,
} from "@/lib/jobs/applyPrep";
import { associateApplicationResumeVersion } from "@/lib/jobs/resumeTailoring";
import { capture } from "@/lib/analytics";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

type ApplyMode = "quick" | "full";

type JobSummary = {
  id: string;
  title: string;
  company_name: string;
  location: string | null;
  source: string;
  apply_url?: string;
};

type ResumeSuggestion = {
  id: string;
  label: string;
  detail: string;
};

const RESUME_SUGGESTIONS: ResumeSuggestion[] = [
  {
    id: "lead",
    label: "Lead with your most relevant role",
    detail: "Moves the strongest match to the top of your resume for this posting.",
  },
  {
    id: "skills",
    label: "Add missing keywords from the job",
    detail: "Suggests skills already in your profile wording — you approve before we apply.",
  },
  {
    id: "trim",
    label: "Trim unrelated bullet points",
    detail: "Shortens older roles so the first page stays focused.",
  },
];

type ApplicationOut = { data: { id: string; job_id: string; status: string } };

export default function ApplyScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [job, setJob] = useState<JobSummary | null>(null);
  const [loadStatus, setLoadStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [mode, setMode] = useState<ApplyMode>("quick");
  const [accepted, setAccepted] = useState<Record<string, boolean>>({});
  const [prep, setPrep] = useState<ApplyPrep | null>(null);
  const [prepLoading, setPrepLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [workAuth, setWorkAuth] = useState("");
  const [motivation, setMotivation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const candidate = useSessionStore((s) => s.candidate);
  const resumeReady = candidate?.resume_ready;
  const accessToken = useSessionStore((s) => s.accessToken);
  const refreshMe = useSessionStore((s) => s.refreshMe);

  const dailyCap = candidate?.applications_daily_cap ?? 0;
  const usedToday = candidate?.applications_count_day ?? 0;
  const remainingToday =
    dailyCap > 0 ? Math.max(0, dailyCap - usedToday) : candidate?.can_prepare ? null : 0;
  const prepBlocked = !candidate?.can_prepare || (dailyCap > 0 && remainingToday === 0);

  const loadJob = useCallback(async () => {
    if (!id) return;
    setLoadStatus("loading");
    try {
      await refreshMe();
      const body = await apiGet<{ data: JobSummary }>(`/api/v1/jobs/${id}`);
      setJob(body.data);
      setLoadStatus("ready");
    } catch {
      setLoadStatus("error");
    }
  }, [id, refreshMe]);

  useEffect(() => {
    void loadJob();
  }, [loadJob]);

  // Never throws and never blocks: failures collapse to "unavailable".
  const loadPrep = useCallback(async () => {
    if (!id) return;
    setPrepLoading(true);
    try {
      setPrep(await loadApplyPrep(id));
    } catch {
      setPrep(UNAVAILABLE_APPLY_PREP);
    } finally {
      setPrepLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadPrep();
  }, [loadPrep]);

  useEffect(() => {
    if (!accessToken) {
      router.replace("/welcome");
      return;
    }
    if (resumeReady === false) {
      router.replace("/resume");
    }
  }, [accessToken, resumeReady, router]);

  const locationLabel = job?.location ?? "this country";

  const questionsComplete =
    notice.trim().length > 0 &&
    workAuth.trim().length > 0 &&
    motivation.trim().length > 0;

  // Gate only on employer questions + entitlement — never on resume suggestions.
  const canCreateDraft = questionsComplete && !prepBlocked;

  const disabledReason = useMemo(() => {
    if (prepBlocked) {
      if (candidate?.free_launch) {
        return "You've used today's applications. More tomorrow.";
      }
      if (!candidate?.can_prepare) {
        return "Subscribe to prepare applications";
      }
      return "Daily application cap reached. Come back tomorrow or upgrade";
    }
    if (!notice.trim()) return "Add your notice period";
    if (!workAuth.trim()) {
      return "Answer right-to-work — we never guess this";
    }
    if (!motivation.trim()) return "Add a short note on why this role";
    return null;
  }, [
    prepBlocked,
    candidate?.can_prepare,
    notice,
    workAuth,
    motivation,
  ]);

  const toggleSuggestion = (suggestionId: string, value: boolean) => {
    setAccepted((prev) => ({ ...prev, [suggestionId]: value }));
  };

  const createApplication = async (
    afterCreate: (appId: string) => Promise<void>,
  ) => {
    if (!id || !canCreateDraft) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await apiPost<ApplicationOut>("/api/v1/applications", {
        job_id: id,
        mode,
        answers: {
          notice: notice.trim(),
          work_auth: workAuth.trim(),
          motivation: motivation.trim(),
        },
      });
      if (prep?.resumeChoice === "version" && prep.versionId) {
        try {
          await associateApplicationResumeVersion(created.data.id, {
            resumeVersionId: prep.versionId,
          });
        } catch {
          // Not fatal: the preview screen shows which resume is attached and lets you change it.
        }
      }
      await afterCreate(created.data.id);
    } catch (e) {
      if (e instanceof ApiError && (e.code === "ai_failed" || e.status === 503)) {
        capture("ai_failure", { feature: "application.tailor", error_type: e.code || "503" });
        router.replace({ pathname: "/apply/ai-failed", params: { id: id || "" } });
        return;
      }
      const message = userFacingApiError(e, "Couldn’t save application");
      if (message.toLowerCase().includes("resume")) {
        router.push("/resume");
        return;
      }
      if (
        message.toLowerCase().includes("subscribe") ||
        message.toLowerCase().includes("plan") ||
        message.toLowerCase().includes("402") ||
        message.toLowerCase().includes("cap") ||
        message.toLowerCase().includes("authorization")
      ) {
        router.push("/paywall");
        return;
      }
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const onCreateDraft = () =>
    void createApplication(async (appId) => {
      router.replace({
        pathname: "/apply/preview/[id]",
        params: { id: appId },
      });
    });

  const onAlreadyApplied = () =>
    void createApplication(async (appId) => {
      await apiPatch(`/api/v1/applications/${appId}`, {
        status: "submitted_unconfirmed",
      });
      router.replace("/(tabs)/applications");
    });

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
        <View style={styles.headerText}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {job?.title ?? "Prepare application"}
          </Text>
          {job ? (
            <Text style={styles.headerSub}>
              {job.company_name} · via {job.source}
            </Text>
          ) : null}
        </View>
      </View>

      {loadStatus === "loading" ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.jade} />
        </View>
      ) : null}

      {loadStatus === "error" ? (
        <DataState
          kind="error"
          title="Couldn’t load job"
          body="Check your connection and try again."
          actionLabel="Try again"
          onAction={() => void loadJob()}
        />
      ) : null}

      {loadStatus === "ready" && job ? (
        <>
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View
              style={styles.meter}
              accessibilityRole="summary"
              accessibilityLabel="Application capacity"
            >
              <Text style={styles.meterTitle}>
                {candidate?.can_prepare
                  ? dailyCap > 0
                    ? `${remainingToday} of ${dailyCap} left today`
                    : "Plan active — prepare when ready"
                  : "No prepare entitlement"}
              </Text>
              <Text style={styles.meterBody}>
                {candidate?.can_prepare
                  ? dailyCap > 0
                    ? `Used ${usedToday} today · plan ${candidate.plan || "active"}`
                    : `Plan ${candidate.plan || "active"} · caps sync from your account`
                  : "Browse stays free. Preparing applications needs an active plan."}
              </Text>
              {prepBlocked ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open subscription options"
                  onPress={() => router.push("/paywall")}
                  style={styles.meterCta}
                >
                  <Text style={styles.meterCtaText}>See plans</Text>
                </Pressable>
              ) : null}
            </View>

            <View
              style={styles.modeToggle}
              accessibilityRole="radiogroup"
              accessibilityLabel="Application mode"
            >
              {(["quick", "full"] as const).map((m) => (
                <Pressable
                  key={m}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: mode === m }}
                  onPress={() => setMode(m)}
                  style={[styles.modeBtn, mode === m && styles.modeBtnOn]}
                >
                  <Text style={styles.modeBtnText}>
                    {m === "quick" ? "Quick" : "Full"}
                  </Text>
                </Pressable>
              ))}
            </View>

            <EnterUp style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>Resume for this job</Text>
                {prep?.tailored ? (
                  <Text style={styles.badgeOk}>Tailored</Text>
                ) : (
                  <Text style={styles.badge}>
                    {prep && prep.status !== "unavailable" ? "Master resume" : "Prep checklist"}
                  </Text>
                )}
              </View>

              {prepLoading ? (
                <Text style={styles.suggestionDetail} accessibilityLiveRegion="polite">
                  Checking your resume for this job…
                </Text>
              ) : null}

              {!prepLoading && prep && prep.status !== "unavailable" ? (
                <>
                  {prep.tailored ? (
                    <Text style={styles.suggestionDetail}>
                      We’ll attach your tailored version for this job. Your master resume stays
                      unchanged.
                    </Text>
                  ) : (
                    <>
                      <Text style={styles.suggestionLabel}>Tailor resume first</Text>
                      <Text style={styles.suggestionDetail}>
                        Optional. You haven’t accepted any tailoring changes yet, so we’ll use your
                        master resume. You can still continue.
                      </Text>
                    </>
                  )}
                  {prep.pending.length > 0 ? (
                    <Text style={styles.suggestionDetail}>
                      {prep.pending.length} suggestion{prep.pending.length === 1 ? "" : "s"} waiting
                      {prep.needsInput.length
                        ? ` · ${prep.needsInput.length} need${prep.needsInput.length === 1 ? "s" : ""} details only you can supply`
                        : ""}
                      .
                    </Text>
                  ) : null}
                  {prep.readiness !== "unavailable" && prep.readiness !== "unknown" ? (
                    <Text style={styles.suggestionDetail}>
                      Evidence for required skills:{" "}
                      {prep.readiness === "ready"
                        ? "enough relevant evidence on your resume"
                        : prep.readiness === "needs_clarification"
                          ? "partly evidenced — clarify existing work if it’s true"
                          : "little evidence found yet"}
                      . This is about your resume, not a chance of being hired.
                    </Text>
                  ) : null}
                  {prep.mandatoryGaps.length > 0 ? (
                    <Text style={styles.suggestionDetail}>
                      Required skills not evidenced yet:{" "}
                      {prep.mandatoryGaps.map((g) => g.display_name).join(", ")}. Only add what’s true.
                    </Text>
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Tailor resume for this job"
                    onPress={() =>
                      router.push({ pathname: "/job/resume-tailor/[id]", params: { id: id! } })
                    }
                    style={styles.linkBtn}
                  >
                    <Text style={styles.linkText}>
                      {prep.tailored ? "Review tailored version" : "Tailor resume"}
                    </Text>
                  </Pressable>
                </>
              ) : null}

              {!prepLoading && (!prep || prep.status === "unavailable") ? (
                <>
                  <Text style={styles.suggestionDetail}>
                    We couldn’t check your resume against this job right now, so tailoring details
                    are unavailable. You can still continue with your master resume.
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Retry checking your resume for this job"
                    onPress={() => void loadPrep()}
                    style={styles.linkBtn}
                  >
                    <Text style={styles.linkText}>Try again</Text>
                  </Pressable>
                  <Text style={styles.sectionLabel}>Optional prep checklist</Text>
                  {RESUME_SUGGESTIONS.map((s) => (
                    <View key={s.id} style={styles.suggestionRow}>
                      <View style={styles.suggestionCopy}>
                        <Text style={styles.suggestionLabel}>{s.label}</Text>
                        <Text style={styles.suggestionDetail}>{s.detail}</Text>
                      </View>
                      <Switch
                        accessibilityLabel={`Mark done: ${s.label}`}
                        value={!!accepted[s.id]}
                        onValueChange={(v) => toggleSuggestion(s.id, v)}
                        trackColor={{ false: colors.line, true: colors.jade }}
                        thumbColor={colors.surface}
                      />
                    </View>
                  ))}
                </>
              ) : null}
            </EnterUp>

            <EnterUp delayMs={80} style={styles.questions}>
              <Text style={styles.sectionLabel}>Employer questions</Text>

              <View style={styles.fieldCard}>
                <Text style={styles.fieldLabel}>Notice period</Text>
                <TextInput
                  value={notice}
                  onChangeText={setNotice}
                  placeholder="e.g. 1 month"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                  accessibilityLabel="Notice period"
                />
              </View>

              <View style={[styles.fieldCard, !workAuth.trim() && styles.fieldWarn]}>
                <Text style={styles.fieldLabel}>
                  Are you allowed to work in {locationLabel}?
                </Text>
                <Text style={styles.fieldHint}>
                  We never guess this. Only you can answer.
                </Text>
                <TextInput
                  value={workAuth}
                  onChangeText={setWorkAuth}
                  placeholder="Your answer"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                  accessibilityLabel={`Right to work in ${locationLabel}`}
                />
              </View>

              <View style={styles.fieldCard}>
                <Text style={styles.fieldLabel}>Why this role?</Text>
                <TextInput
                  value={motivation}
                  onChangeText={setMotivation}
                  placeholder="One or two sentences"
                  placeholderTextColor={colors.muted}
                  style={[styles.input, styles.inputMulti]}
                  multiline
                  accessibilityLabel="Why this role"
                />
              </View>
            </EnterUp>

            {error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: (!canCreateDraft && !prepBlocked) || submitting }}
              disabled={submitting || (!canCreateDraft && !prepBlocked)}
              onPress={() => {
                if (prepBlocked) {
                  router.push("/paywall");
                  return;
                }
                onCreateDraft();
              }}
              style={[
                styles.primary,
                ((!canCreateDraft && !prepBlocked) || submitting) && styles.primaryOff,
                prepBlocked && styles.primaryGate,
              ]}
            >
              <Text
                style={[
                  styles.primaryText,
                  !canCreateDraft && !prepBlocked && styles.primaryTextOff,
                ]}
              >
                {submitting
                  ? "Preparing…"
                  : prepBlocked
                    ? "See plans to continue"
                    : "Preview application package"}
              </Text>
            </Pressable>
            {!canCreateDraft && disabledReason ? (
              <Text style={styles.footerHint}>{disabledReason}</Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canCreateDraft || submitting }}
              disabled={!canCreateDraft || submitting}
              onPress={onAlreadyApplied}
              style={styles.secondary}
            >
              <Text style={styles.secondaryText}>I already applied</Text>
            </Pressable>
            <Text style={styles.legal}>
              We mark it Applied only after you confirm or the employer replies.
            </Text>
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
    gap: 12,
  },
  meter: {
    padding: 14,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    gap: 6,
  },
  meterTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.lead,
    fontWeight: "600",
    color: colors.ink,
  },
  meterBody: { fontSize: fontSizes.small, lineHeight: 19, color: colors.muted },
  meterCta: {
    alignSelf: "flex-start",
    marginTop: 4,
    minHeight: 44,
    justifyContent: "center",
  },
  meterCtaText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.body,
    fontWeight: "600",
    color: colors.jade,
  },
  primaryGate: {
    backgroundColor: colors.jade,
    opacity: 1,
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
  headerText: { flex: 1, gap: 2 },
  headerTitle: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  headerSub: { fontSize: fontSizes.label, color: colors.muted },
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 16,
    paddingBottom: 24,
    gap: 24,
  },
  modeToggle: {
    flexDirection: "row",
    padding: 4,
    borderRadius: radii.button,
    backgroundColor: colors.line,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    height: 40,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  modeBtnOn: {
    backgroundColor: colors.surface,
    shadowColor: colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  modeBtnText: { fontSize: fontSizes.small, fontWeight: "600", color: colors.ink },
  card: {
    padding: 20,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    gap: 16,
    flexShrink: 0,
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: colors.ink, flex: 1 },
  badgeOk: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.tag,
    backgroundColor: colors["tint-green"],
    color: colors["on-tint-green"],
    overflow: "hidden",
  },
  linkBtn: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  linkText: { fontSize: fontSizes.body, fontWeight: "600", color: colors.jade },
  badge: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.tag,
    backgroundColor: colors["tint-amber"],
    color: colors["on-tint-amber"],
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flexShrink: 0,
  },
  suggestionCopy: { flex: 1, gap: 4 },
  suggestionLabel: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  suggestionDetail: { fontSize: fontSizes.small, lineHeight: 19, color: colors.muted },
  questions: { gap: 12, flexShrink: 0 },
  sectionLabel: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    color: colors.muted,
  },
  fieldCard: {
    padding: 20,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    gap: 8,
    flexShrink: 0,
  },
  fieldWarn: {
    borderWidth: 2,
    borderColor: colors["on-tint-red"],
  },
  fieldLabel: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  fieldHint: { fontSize: fontSizes.small, color: colors.muted },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.button,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: fontSizes.body,
    color: colors.ink,
    backgroundColor: colors.paper,
  },
  inputMulti: { minHeight: 88, textAlignVertical: "top" },
  error: { fontSize: fontSizes.body, color: colors.danger, textAlign: "center" },
  footer: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
    gap: 8,
  },
  primary: {
    height: 56,
    borderRadius: radii.button,
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryOff: { backgroundColor: colors.line },
  primaryText: { color: colors.surface, fontWeight: "600", fontSize: fontSizes.lead },
  primaryTextOff: { color: colors.muted },
  footerHint: { fontSize: fontSizes.small, color: colors.muted, textAlign: "center" },
  secondary: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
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
    marginTop: 8,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: radii.button,
    backgroundColor: colors.ink,
    justifyContent: "center",
  },
  retryText: { color: colors.surface, fontWeight: "600" },
});