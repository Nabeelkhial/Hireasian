import { Button } from "@/components/ui/Button";
import {
  analyzeJobResume,
  classificationLabel,
  decideImprovement,
  fetchJobResumeAnalysis,
  formatCoverageFraction,
  groupRequirements,
  userFacingJsriError,
  type JsriAnalysis,
  type JsriRequirement,
} from "@/lib/jobs/resumeAnalysis";
import { useSessionStore } from "@/stores/session";
import { colors, fontSize, radius, space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function CoverageCard({
  title,
  block,
}: {
  title: string;
  block?: {
    denominator?: number;
    demonstrated_fraction?: number | null;
    claimed_fraction?: number | null;
    counts?: Record<string, number>;
  };
}) {
  const denom = block?.denominator ?? 0;
  if (!block || denom === 0) {
    return (
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>{title}</Text>
        <Text style={styles.muted}>Not enough structured requirements to summarise.</Text>
      </View>
    );
  }
  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>{title}</Text>
      <Text style={styles.scoreLine}>
        Demonstrated {formatCoverageFraction(block.demonstrated_fraction, denom)}
      </Text>
      <Text style={styles.muted}>
        Claimed {formatCoverageFraction(block.claimed_fraction, denom)} · {denom} requirements
      </Text>
      <Text style={styles.limit}>
        Missing evidence is not proof you lack a skill. This is not a hiring prediction.
      </Text>
    </View>
  );
}

function ReqCard({ req }: { req: JsriRequirement }) {
  const [open, setOpen] = useState(false);
  const evidence = req.mapping?.candidate_evidence || [];
  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>{req.display_name || req.display_text}</Text>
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
          accessibilityLabel={`${open ? "Hide" : "Show"} evidence for ${req.display_name || "requirement"}`}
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
    </View>
  );
}

export default function JobResumeAnalysisScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [analysis, setAnalysis] = useState<JsriAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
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
    const previous = analysis;
    try {
      const data = await analyzeJobResume(id);
      setAnalysis(data);
      setInfo("Analysis updated from your current resume facts and this job posting.");
    } catch (e) {
      setError(userFacingJsriError(e));
      if (previous) setAnalysis(previous);
    } finally {
      setAnalyzing(false);
      inFlight.current = false;
    }
  };

  const onDecision = async (
    improvementId: string,
    decision: "accept" | "reject" | "edit",
  ) => {
    if (!id || inFlight.current) return;
    setBusyId(improvementId);
    setError(null);
    try {
      const data = await decideImprovement(id, improvementId, decision);
      setAnalysis(data);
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
    } catch (e) {
      setError(userFacingJsriError(e));
    } finally {
      setBusyId(null);
    }
  };

  const groups = groupRequirements(analysis?.requirements);
  const groupOrder: Array<{ key: keyof typeof groups; title: string }> = [
    { key: "demonstrated", title: "Demonstrated evidence" },
    { key: "claimed", title: "Claimed only" },
    { key: "partial", title: "Partial or supported" },
    { key: "transferable", title: "Transferable evidence" },
    { key: "not_evidenced", title: "No supporting evidence yet" },
  ];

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
        <View style={styles.center}>
          <ActivityIndicator color={colors.jade} />
          <Text style={styles.muted}>Analysing evidence for this job…</Text>
        </View>
      ) : null}

      {!loading && error && !analysis ? (
        <View style={styles.center}>
          <Text style={styles.stateTitle}>{error}</Text>
          <Button label="Try again" onPress={() => void load()} />
        </View>
      ) : null}

      {!loading && analysis ? (
        <>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.lead}>
              Explains how your resume evidence relates to this posting. Separate from the fit score
              above — not a chance of being hired.
            </Text>

            <View style={styles.panel}>
              <Text style={styles.eyebrow}>EXISTING MATCH (match-1.0)</Text>
              <Text style={styles.scoreLine}>
                {analysis.match_1_0?.overall_score != null
                  ? `${analysis.match_1_0.overall_score} / 100`
                  : "Not scored yet"}
              </Text>
              <Text style={styles.muted}>
                Marketplace compatibility. Kept separate from requirement coverage below.
              </Text>
              {(analysis.match_1_0?.data_limitations?.length ?? 0) > 0 ? (
                <Text style={styles.limit}>{analysis.match_1_0!.data_limitations!.join(" · ")}</Text>
              ) : null}
            </View>

            <Text style={styles.sectionTitle}>Requirement coverage</Text>
            <Text style={styles.muted}>
              {analysis.requirement_coverage?.disclaimer ||
                "Demonstrated and claimed coverage are shown separately. No single JSRI hireability score."}
            </Text>
            <CoverageCard
              title="Mandatory skills"
              block={analysis.requirement_coverage?.mandatory_skills}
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
                <Text style={styles.limit}>{analysis.application_readiness.note}</Text>
              </View>
            ) : null}

            {error ? <Text style={styles.error}>{error}</Text> : null}
            {info ? <Text style={styles.info}>{info}</Text> : null}

            <Text style={styles.sectionTitle}>Requirements & evidence</Text>
            {groupOrder.map(({ key, title }) => {
              const list = groups[key];
              if (!list.length) return null;
              return (
                <View key={key} style={styles.group}>
                  <Text style={styles.groupTitle}>{title}</Text>
                  {list.map((r) => (
                    <ReqCard key={r.requirement_id} req={r} />
                  ))}
                </View>
              );
            })}

            <Text style={styles.sectionTitle}>Suggested improvements</Text>
            <Text style={styles.muted}>
              Optional. Accepting only records your decision — we never change resume facts here.
            </Text>
            {(analysis.improvements || []).length === 0 ? (
              <Text style={styles.muted}>No improvement suggestions for this analysis.</Text>
            ) : (
              (analysis.improvements || []).map((imp) => (
                <View key={imp.improvement_id} style={styles.panel}>
                  <Text style={styles.panelTitle}>{imp.title}</Text>
                  <Text style={styles.body}>{imp.action}</Text>
                  {imp.why ? <Text style={styles.muted}>{imp.why}</Text> : null}
                  {imp.candidate_decision ? (
                    <Text style={styles.info}>Your decision: {imp.candidate_decision}</Text>
                  ) : (
                    <View style={styles.actions}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Accept suggestion ${imp.title}`}
                        disabled={busyId === imp.improvement_id}
                        onPress={() => void onDecision(imp.improvement_id, "accept")}
                        style={[styles.actionBtn, styles.confirmBtn]}
                      >
                        {busyId === imp.improvement_id ? (
                          <ActivityIndicator color={colors.jade} />
                        ) : (
                          <Text style={styles.confirmLabel}>Accept</Text>
                        )}
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Edit suggestion ${imp.title} in tailor`}
                        disabled={busyId === imp.improvement_id}
                        onPress={() => void onDecision(imp.improvement_id, "edit")}
                        style={[styles.actionBtn, styles.rejectBtn]}
                      >
                        <Text style={styles.rejectLabel}>Edit</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Dismiss suggestion ${imp.title}`}
                        disabled={busyId === imp.improvement_id}
                        onPress={() => void onDecision(imp.improvement_id, "reject")}
                        style={[styles.actionBtn, styles.rejectBtn]}
                      >
                        <Text style={styles.rejectLabel}>Dismiss</Text>
                      </Pressable>
                    </View>
                  )}
                  {imp.note ? <Text style={styles.limit}>{imp.note}</Text> : null}
                </View>
              ))
            )}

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
    paddingBottom: 160,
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
  body: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  limit: { fontSize: 12, color: colors.muted, lineHeight: 16 },
  badge: { fontSize: 13, fontWeight: "500", color: colors.jade },
  evidence: { fontSize: 13, color: colors.ink, fontStyle: "italic", lineHeight: 18 },
  group: { gap: 8, flexShrink: 0 },
  groupTitle: { fontSize: 14, fontWeight: "600", color: colors.ink },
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
  link: { fontSize: 14, color: colors.jade, fontWeight: "500" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  stateTitle: { fontSize: 16, fontWeight: "600", color: colors.ink, textAlign: "center" },
  error: { fontSize: 13, color: colors.danger },
  info: { fontSize: 13, color: colors.jade },
});
