import { NarratedAnalyzeStepper } from "@/components/job/NarratedAnalyzeStepper";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import {
  analyzeJobResume,
  bucketByPriority,
  classificationLabel,
  currentKeywordCoverage,
  decideImprovement,
  fetchJobResumeAnalysis,
  formatCoverageFraction,
  groupRequirements,
  isMissingRequirement,
  muteImprovement,
  PRIORITY_BUCKET_LABELS,
  projectedKeywordCoverage,
  unmuteImprovement,
  userFacingJsriError,
  type JsriAnalysis,
  type JsriRequirement,
  type PriorityBucketKey,
} from "@/lib/jobs/resumeAnalysis";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { useSessionStore } from "@/stores/session";
import { space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

function CoverageCard({
  title,
  block,
  projectedExtra,
}: {
  title: string;
  block?: {
    denominator?: number;
    demonstrated_fraction?: number | null;
    claimed_fraction?: number | null;
    counts?: Record<string, number>;
  };
  /** Items the candidate marked "I have this" — drives the projected line. */
  projectedExtra?: number;
}) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const denom = block?.denominator ?? 0;
  if (!block || denom === 0) {
    return (
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>{title}</Text>
        <Text style={styles.muted}>Not enough structured requirements to summarise.</Text>
      </View>
    );
  }
  const current = currentKeywordCoverage(block);
  const projected = projectedExtra != null ? projectedKeywordCoverage(block, projectedExtra) : null;
  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>{title}</Text>
      <Text style={styles.scoreLine}>
        Current keyword coverage {formatCoverageFraction(current, denom)}
      </Text>
      <Text style={styles.muted}>
        Demonstrated {formatCoverageFraction(block.demonstrated_fraction, denom)} · Claimed{" "}
        {formatCoverageFraction(block.claimed_fraction, denom)} · {denom} requirements
      </Text>
      {projected != null && projectedExtra ? (
        <Text style={styles.body}>
          Projected keyword coverage {formatCoverageFraction(projected, denom)} — only if you add
          real evidence for the {projectedExtra} item{projectedExtra === 1 ? "" : "s"} you marked
          “I have this”.
        </Text>
      ) : null}
      <Text style={styles.limit}>
        Keyword coverage of this posting’s requirements — not a chance of being hired. Missing
        evidence is not proof you lack a skill.
      </Text>
    </View>
  );
}

type MissingDecision = "have" | "skip" | null;

function ReqCard({
  req,
  highlight,
  decision,
  busy,
  onHave,
  onSkip,
  onOpenTailor,
}: {
  req: JsriRequirement;
  highlight?: boolean;
  /** Present only for missing requirements. */
  decision?: MissingDecision;
  busy?: boolean;
  onHave?: () => void;
  onSkip?: () => void;
  onOpenTailor?: () => void;
}) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [open, setOpen] = useState(false);
  const evidence = req.mapping?.candidate_evidence || [];
  const name = req.display_name || req.display_text || "requirement";
  const missing = isMissingRequirement(req);
  return (
    <View style={[styles.panel, highlight && styles.panelHighlight]}>
      <Text style={styles.panelTitle}>{name}</Text>
      <Text style={styles.badge}>{classificationLabel(req.mapping?.classification)}</Text>
      {req.priority ? (
        <Text style={styles.muted}>
          {req.priority === "mandatory"
            ? "Mandatory"
            : req.priority === "preferred"
              ? "Preferred"
              : req.priority}
          {req.kind ? ` · ${req.kind}` : ""}
        </Text>
      ) : null}
      {req.mapping?.explanation ? <Text style={styles.body}>{req.mapping.explanation}</Text> : null}
      {req.mapping?.note ? <Text style={styles.limit}>{req.mapping.note}</Text> : null}
      {evidence.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${open ? "Hide" : "Show"} evidence for ${name}`}
          onPress={() => setOpen((v) => !v)}
          style={styles.linkBtn}
        >
          <Text style={styles.link}>{open ? "Hide evidence" : "Show evidence"}</Text>
        </Pressable>
      ) : null}
      {open
        ? evidence.map((e, i) => (
            <Text key={e.evidence_id || String(i)} style={styles.evidence}>
              “{e.supporting_text}”
            </Text>
          ))
        : null}
      {missing && onHave && onSkip ? (
        decision === "have" ? (
          <>
            <Text style={styles.info}>
              Marked “I have this”. Nothing is added until you write it yourself in Tailor.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open tailor to add ${name}`}
              onPress={onOpenTailor}
              style={styles.linkBtn}
            >
              <Text style={styles.link}>Open in Tailor</Text>
            </Pressable>
          </>
        ) : decision === "skip" ? (
          <Text style={styles.muted}>Skipped — you don’t have this, and that’s fine.</Text>
        ) : (
          <View style={styles.missingActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`I have ${name} — add to draft`}
              disabled={busy}
              onPress={onHave}
              style={[styles.missingBtn, styles.confirmBtn]}
            >
              {busy ? (
                <ActivityIndicator color={colors.jade} />
              ) : (
                <Text style={styles.confirmLabel}>I have this — add to draft</Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`I don’t have ${name} — skip`}
              disabled={busy}
              onPress={onSkip}
              style={[styles.missingBtn, styles.rejectBtn]}
            >
              <Text style={styles.rejectLabel}>Don’t have this — skip</Text>
            </Pressable>
          </View>
        )
      ) : null}
    </View>
  );
}

export default function JobResumeAnalysisScreen() {
  const { id, focus } = useLocalSearchParams<{ id: string; focus?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const accessToken = useSessionStore((s) => s.accessToken);
  const [analysis, setAnalysis] = useState<JsriAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [localDecisions, setLocalDecisions] = useState<Record<string, "have" | "skip">>({});
  const [showMuted, setShowMuted] = useState(false);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (!id || !accessToken) {
      setLoading(false);
      setError("Sign in to analyse your resume for this job.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchJobResumeAnalysis(id);
      setAnalysis(data);
    } catch (e) {
      setError(userFacingJsriError(e));
    } finally {
      setLoading(false);
    }
  }, [id, accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAnalyze = async () => {
    if (!id || !accessToken || inFlight.current) return;
    inFlight.current = true;
    setAnalyzing(true);
    setError(null);
    setInfo(null);
    try {
      const data = await analyzeJobResume(id);
      setAnalysis(data);
      setInfo("Analysis updated from your current resume facts and this job posting.");
    } catch (e) {
      // Keep the previous analysis on screen, but never fail silently.
      setError(userFacingJsriError(e));
    } finally {
      setAnalyzing(false);
      inFlight.current = false;
    }
  };

  const decideOne = async (
    improvementId: string,
    decision: "accept" | "reject" | "edit",
  ): Promise<boolean> => {
    if (!id || inFlight.current) return false;
    inFlight.current = true;
    setBusyId(improvementId);
    setError(null);
    try {
      const data = await decideImprovement(id, improvementId, decision);
      setAnalysis(data);
      return true;
    } catch (e) {
      setError(userFacingJsriError(e));
      return false;
    } finally {
      setBusyId(null);
      inFlight.current = false;
    }
  };

  const onDecision = async (improvementId: string, decision: "accept" | "reject" | "edit") => {
    const ok = await decideOne(improvementId, decision);
    if (!ok) return;
    if (decision === "edit") {
      setInfo("Marked for edit — open Job tailor to change facts yourself. We never auto-write.");
      router.push(`/job/resume-tailor/${id}`);
      return;
    }
    setInfo(
      decision === "accept"
        ? "Noted — we did not change your resume facts. Edit facts separately if you want this on your profile."
        : "Suggestion dismissed.",
    );
  };

  const onMute = async (improvementId: string, mute: boolean) => {
    if (!id || inFlight.current) return;
    inFlight.current = true;
    setBusyId(improvementId);
    setError(null);
    try {
      const data = mute ? await muteImprovement(id, improvementId) : await unmuteImprovement(id, improvementId);
      setAnalysis(data);
      setInfo(mute ? "Hidden — your resume isn’t changed. You can show it again below." : "Showing this suggestion again.");
    } catch (e) {
      setError(userFacingJsriError(e));
    } finally {
      setBusyId(null);
      inFlight.current = false;
    }
  };

  const gapImprovementFor = (req: JsriRequirement) =>
    (analysis?.improvements || []).find(
      (i) => i.requirement_id === req.requirement_id && i.kind === "add_existing_evidence",
    );

  const decisionFor = (req: JsriRequirement): MissingDecision => {
    const imp = gapImprovementFor(req);
    if (imp?.candidate_decision === "edit") return "have";
    if (imp?.candidate_decision === "reject") return "skip";
    return localDecisions[req.requirement_id] ?? null;
  };

  const onHave = async (req: JsriRequirement) => {
    const imp = gapImprovementFor(req);
    if (imp && !imp.candidate_decision) {
      const ok = await decideOne(imp.improvement_id, "edit");
      if (!ok) return;
    }
    setLocalDecisions((d) => ({ ...d, [req.requirement_id]: "have" }));
    router.push({
      pathname: "/job/resume-tailor/[id]",
      params: { id: id!, focus: req.requirement_id },
    });
  };

  const onSkip = async (req: JsriRequirement) => {
    const imp = gapImprovementFor(req);
    if (imp && !imp.candidate_decision) {
      const ok = await decideOne(imp.improvement_id, "reject");
      if (!ok) return;
    }
    setLocalDecisions((d) => ({ ...d, [req.requirement_id]: "skip" }));
  };

  const groups = groupRequirements(analysis?.requirements);
  const missing = groups.not_evidenced.filter(isMissingRequirement);
  const missingBuckets = bucketByPriority(missing);
  const bucketOrder: PriorityBucketKey[] = ["critical", "bonus", "nice"];
  const focusKey = (focus ?? "").trim().toLowerCase();
  const isFocus = (r: JsriRequirement) =>
    Boolean(focusKey) &&
    (r.requirement_id.toLowerCase() === focusKey ||
      (r.display_name ?? "").trim().toLowerCase() === focusKey);
  const focusReq = (analysis?.requirements || []).find(isFocus);

  const groupOrder: Array<{ key: keyof typeof groups; title: string }> = [
    { key: "demonstrated", title: "Demonstrated evidence" },
    { key: "claimed", title: "Claimed only" },
    { key: "partial", title: "Partial or supported" },
    { key: "transferable", title: "Transferable evidence" },
  ];

  const mandatoryHave = missing.filter(
    (r) => r.priority === "mandatory" && r.kind === "skill" && decisionFor(r) === "have",
  ).length;

  const handledGapIds = new Set(missing.map((r) => r.requirement_id));
  const visibleImprovements = (analysis?.improvements || []).filter(
    (i) =>
      !i.muted &&
      !(i.kind === "add_existing_evidence" && i.requirement_id && handledGapIds.has(i.requirement_id)),
  );
  const mutedImprovements = (analysis?.improvements || []).filter((i) => i.muted);

  const renderMissing = (r: JsriRequirement) => (
    <ReqCard
      key={r.requirement_id}
      req={r}
      highlight={isFocus(r)}
      decision={decisionFor(r)}
      busy={busyId === gapImprovementFor(r)?.improvement_id}
      onHave={() => void onHave(r)}
      onSkip={() => void onSkip(r)}
      onOpenTailor={() =>
        router.push({
          pathname: "/job/resume-tailor/[id]",
          params: { id: id!, focus: r.requirement_id },
        })
      }
    />
  );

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
        <Text style={styles.headerTitle}>Resume vs this job</Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <View style={styles.centerTop}>
          <NarratedAnalyzeStepper />
        </View>
      ) : null}

      {!loading && error && !analysis ? (
        <DataState
          kind="error"
          title="Couldn’t analyse your resume"
          body={error}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : null}

      {!loading && analysis ? (
        <>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.lead}>
              Explains how your resume evidence relates to this posting. Separate from the fit score
              above — not a chance of being hired.
            </Text>

            {analyzing ? <NarratedAnalyzeStepper /> : null}

            {error ? (
              <View style={styles.panel} accessibilityRole="alert">
                <Text style={styles.error}>{error}</Text>
                <Button label="Try again" onPress={() => void runAnalyze()} disabled={analyzing} />
              </View>
            ) : null}
            {info ? <Text style={styles.info}>{info}</Text> : null}

            <View style={styles.panel}>
              <Text style={styles.eyebrow}>EXISTING MATCH (match-1.0)</Text>
              <Text style={styles.scoreLine}>
                {analysis.match_1_0?.overall_score != null
                  ? `${analysis.match_1_0.overall_score} / 100`
                  : "Not scored yet"}
              </Text>
              <Text style={styles.muted}>
                Marketplace compatibility, not a chance of being hired. Kept separate from keyword
                coverage below.
              </Text>
              {(analysis.match_1_0?.data_limitations?.length ?? 0) > 0 ? (
                <Text style={styles.limit}>{analysis.match_1_0!.data_limitations!.join(" · ")}</Text>
              ) : null}
            </View>

            <Text style={styles.sectionTitle}>Keyword coverage</Text>
            <Text style={styles.muted}>
              {analysis.requirement_coverage?.disclaimer ||
                "Demonstrated and claimed coverage are shown separately. Not a hireability score."}
            </Text>
            <CoverageCard
              title="Mandatory skills"
              block={analysis.requirement_coverage?.mandatory_skills}
              projectedExtra={mandatoryHave > 0 ? mandatoryHave : undefined}
            />
            <CoverageCard
              title="Preferred skills"
              block={analysis.requirement_coverage?.preferred_skills}
            />

            {analysis.application_readiness ? (
              <View style={styles.panel}>
                <Text style={styles.panelTitle}>Application readiness (evidence)</Text>
                <Text style={styles.body}>
                  {(analysis.application_readiness.state || "unknown").replace(/_/g, " ")}
                </Text>
                {analysis.application_readiness.note ? (
                  <Text style={styles.limit}>{analysis.application_readiness.note}</Text>
                ) : null}
              </View>
            ) : null}

            {focusReq && !missing.includes(focusReq) ? (
              <>
                <Text style={styles.sectionTitle}>You asked about</Text>
                <ReqCard req={focusReq} highlight />
              </>
            ) : null}

            {missing.length > 0 ? (
              <>
                <Text style={styles.sectionTitle}>Not evidenced yet</Text>
                <Text style={styles.muted}>
                  Only say “I have this” if it’s true — we won’t add anything you haven’t written.
                </Text>
                {bucketOrder.map((key) => {
                  const list = missingBuckets[key];
                  if (!list.length) return null;
                  return (
                    <View key={key} style={styles.group}>
                      <Text style={styles.groupTitle}>
                        {PRIORITY_BUCKET_LABELS[key]} ({list.length})
                      </Text>
                      {list.map(renderMissing)}
                    </View>
                  );
                })}
              </>
            ) : null}

            <Text style={styles.sectionTitle}>Requirements & evidence</Text>
            {groupOrder.every(({ key }) => groups[key].length === 0) ? (
              <Text style={styles.muted}>No evidenced requirements to show yet.</Text>
            ) : null}
            {groupOrder.map(({ key, title }) => {
              const list = groups[key];
              if (!list.length) return null;
              return (
                <View key={key} style={styles.group}>
                  <Text style={styles.groupTitle}>{title}</Text>
                  {list.map((r) => (
                    <ReqCard key={r.requirement_id} req={r} highlight={isFocus(r)} />
                  ))}
                </View>
              );
            })}

            <Text style={styles.sectionTitle}>Suggested improvements</Text>
            <Text style={styles.muted}>
              Optional. Accepting only records your decision — we never change resume facts here.
            </Text>
            {visibleImprovements.length === 0 ? (
              <Text style={styles.muted}>No other improvement suggestions for this analysis.</Text>
            ) : (
              visibleImprovements.map((imp) => {
                const busy = busyId === imp.improvement_id;
                return (
                  <View key={imp.improvement_id} style={styles.panel}>
                    <Text style={styles.panelTitle}>{imp.title}</Text>
                    <Text style={styles.body}>{imp.action}</Text>
                    {imp.why ? <Text style={styles.muted}>{imp.why}</Text> : null}
                    {imp.candidate_decision ? (
                      <Text style={styles.info}>Your decision: {imp.candidate_decision}</Text>
                    ) : (
                      <>
                        <View style={styles.actions}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Accept suggestion ${imp.title}`}
                            disabled={busy}
                            onPress={() => void onDecision(imp.improvement_id, "accept")}
                            style={[styles.actionBtn, styles.confirmBtn]}
                          >
                            {busy ? (
                              <ActivityIndicator color={colors.jade} />
                            ) : (
                              <Text style={styles.confirmLabel}>Accept</Text>
                            )}
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Edit suggestion ${imp.title} in tailor`}
                            disabled={busy}
                            onPress={() => void onDecision(imp.improvement_id, "edit")}
                            style={[styles.actionBtn, styles.rejectBtn]}
                          >
                            <Text style={styles.rejectLabel}>Edit</Text>
                          </Pressable>
                        </View>
                        <View style={styles.actions}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Dismiss suggestion ${imp.title}`}
                            disabled={busy}
                            onPress={() => void onDecision(imp.improvement_id, "reject")}
                            style={[styles.actionBtn, styles.rejectBtn]}
                          >
                            <Text style={styles.rejectLabel}>Dismiss</Text>
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Mute ${imp.title} — hides it, does not change your resume`}
                            disabled={busy}
                            onPress={() => void onMute(imp.improvement_id, true)}
                            style={[styles.actionBtn, styles.rejectBtn]}
                          >
                            <Text style={styles.rejectLabel}>Mute</Text>
                          </Pressable>
                        </View>
                      </>
                    )}
                    {imp.note ? <Text style={styles.limit}>{imp.note}</Text> : null}
                  </View>
                );
              })
            )}

            {mutedImprovements.length > 0 ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showMuted }}
                  onPress={() => setShowMuted((v) => !v)}
                  style={styles.linkBtn}
                >
                  <Text style={styles.link}>
                    {showMuted ? "Hide" : "Show"} muted suggestions ({mutedImprovements.length})
                  </Text>
                </Pressable>
                {showMuted
                  ? mutedImprovements.map((imp) => (
                      <View key={imp.improvement_id} style={styles.panel}>
                        <Text style={styles.panelTitle}>{imp.title}</Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Show ${imp.title} again`}
                          disabled={busyId === imp.improvement_id}
                          onPress={() => void onMute(imp.improvement_id, false)}
                          style={[styles.actionBtn, styles.rejectBtn]}
                        >
                          <Text style={styles.rejectLabel}>Show again</Text>
                        </Pressable>
                      </View>
                    ))
                  : null}
              </>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/resume/intelligence")}
              style={styles.linkBtn}
            >
              <Text style={styles.link}>Open overall Resume insights</Text>
            </Pressable>
            <View style={{ height: 24 }} />
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            <Button
              label="Tailor resume for this job"
              disabled={analyzing || Boolean(busyId)}
              onPress={() =>
                router.push({ pathname: "/job/resume-tailor/[id]", params: { id: id! } })
              }
            />
            <Button
              label={analyzing ? "Analysing…" : "Refresh analysis"}
              loading={analyzing}
              disabled={analyzing || Boolean(busyId)}
              onPress={() => void runAnalyze()}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/resume/review")}
              style={styles.linkBtn}
            >
              <Text style={styles.link}>Edit resume facts</Text>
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
    paddingBottom: 160,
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
  body: { fontSize: fontSizes.body, color: colors.ink, lineHeight: 20 },
  muted: { fontSize: fontSizes.small, color: colors.muted, lineHeight: 18 },
  limit: { fontSize: fontSizes.label, color: colors.muted, lineHeight: 16 },
  badge: { fontSize: fontSizes.small, fontWeight: "500", color: colors.jade },
  evidence: { fontSize: fontSizes.small, color: colors.ink, fontStyle: "italic", lineHeight: 18 },
  group: { gap: 8, flexShrink: 0 },
  groupTitle: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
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
  linkBtn: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  link: { fontSize: fontSizes.body, color: colors.jade, fontWeight: "500" },
  centerTop: { paddingHorizontal: parseInt(space.screenX, 10), paddingTop: 8 },
  panelHighlight: { borderWidth: 2, borderColor: colors.jade },
  missingActions: { gap: 8, marginTop: 4 },
  missingBtn: {
    minHeight: 44,
    borderRadius: radii.button,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  error: { fontSize: fontSizes.small, color: colors.danger },
  info: { fontSize: fontSizes.small, color: colors.jade },
});
