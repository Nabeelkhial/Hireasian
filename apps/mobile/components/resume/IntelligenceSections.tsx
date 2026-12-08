import {
  SKILL_GROUP_LABELS,
  dimensionTitle,
  evidencePreview,
  formatScoreLabel,
  scoreStatus,
  type RiAnalysis,
  type RiDimension,
  type RiRecommendation,
  type RiSkill,
  type SkillGroupKey,
} from "@/lib/resume/intelligence";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { fontSizes, radii } from "@/lib/theme/type";

const STATUS_COPY: Record<ReturnType<typeof scoreStatus>, string> = {
  insufficient: "Add a few more confirmed facts to score document quality.",
  unscored: "Run analysis when your resume facts are ready.",
  developing: "Useful baseline — focus on clearer evidence in a few sections.",
  solid: "Solid document quality — a few targeted improvements will help.",
  strong: "Strong document evidence quality across most dimensions.",
};

export function QualityHero({
  analysis,
  analyzing,
}: {
  analysis: RiAnalysis;
  analyzing?: boolean;
}) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const rq = analysis.resume_quality;
  const score = rq?.score ?? null;
  const insuff = Boolean(rq?.insufficient_evidence);
  const status = scoreStatus(score, insuff);
  const when = analysis.stored_at || analysis.created_at;

  return (
    <View style={styles.hero} accessibilityRole="summary">
      <Text style={styles.kicker}>Resume Quality</Text>
      {score != null && !analyzing && !insuff ? (
        <ScoreRing score={score} caption="Document quality" size={112} />
      ) : null}
      <Text style={styles.score} accessibilityLabel={`Resume quality ${formatScoreLabel(score, insuff)}`}>
        {analyzing ? "…" : formatScoreLabel(score, insuff)}
      </Text>
      <Text style={styles.status}>{STATUS_COPY[status]}</Text>
      <Text style={styles.measure}>
        Measures how clearly your resume documents your experience — not your worth or chance of being hired.
      </Text>
      {when ? (
        <Text style={styles.meta}>Last analysed {new Date(when).toLocaleString()}</Text>
      ) : null}
      {analysis.engine_version || analysis.ruleset_version ? (
        <Text style={styles.meta}>
          {[analysis.ruleset_version, analysis.engine_version].filter(Boolean).join(" · ")}
        </Text>
      ) : null}
      {insuff && (rq?.insufficient_reasons?.length || 0) > 0 ? (
        <View style={styles.callout}>
          {(rq?.insufficient_reasons ?? []).map((r) => (
            <Text key={r} style={styles.calloutText}>
              {r}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function DimensionList({ dimensions }: { dimensions: RiDimension[] }) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  if (!dimensions.length) {
    return (
      <Text style={styles.emptyInline}>
        Dimension detail appears once there is enough resume information to score.
      </Text>
    );
  }
  return (
    <View style={styles.stack}>
      {dimensions.map((d) => (
        <View key={d.key} style={styles.panel}>
          <View style={styles.dimHead}>
            <Text style={styles.panelTitle}>{dimensionTitle(d.key)}</Text>
            <Text style={styles.dimScore}>
              {d.unavailable || d.score == null ? "—" : `${Math.round(d.score)}/${d.max}`}
            </Text>
          </View>
          <Text style={styles.body}>{d.explanation}</Text>
          {(d.recommendations ?? []).slice(0, 2).map((r) => (
            <Text key={r} style={styles.tip}>
              → {r}
            </Text>
          ))}
          {(d.limitations ?? []).slice(0, 1).map((l) => (
            <Text key={l} style={styles.limit}>
              {l}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Studio pipeline legend — Detected → Why → Propose → You decide */
export function StudioPipeline() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.pipeline} accessibilityRole="summary">
      {(["Detected", "Why it matters", "Proposal", "You decide"] as const).map((label, i) => (
        <View key={label} style={styles.pipelineStep}>
          <Text style={styles.pipelineNum}>{i + 1}</Text>
          <Text style={styles.pipelineLabel}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

export function RecommendationsList({ items }: { items: RiRecommendation[] }) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [dismissed, setDismissed] = useState<Record<string, true>>({});

  if (!items.length) {
    return (
      <Text style={styles.emptyInline}>
        No engine recommendations right now. Keep your facts accurate — we won’t invent achievements.
      </Text>
    );
  }

  const visible = items.filter((_, i) => !dismissed[String(i)]);
  if (!visible.length) {
    return (
      <Text style={styles.emptyInline}>
        Suggestions cleared for this session only. They’ll come back next time unless you fix the underlying facts.
      </Text>
    );
  }

  return (
    <View style={styles.stack}>
      {items.map((r, i) => {
        const key = String(i);
        if (dismissed[key]) return null;
        return (
          <View key={`${r.dimension}-${i}-${r.action}`} style={styles.panel}>
            <Text style={styles.kicker}>
              {r.priority != null ? `Priority ${r.priority}` : "Suggestion"}
              {r.dimension ? ` · ${dimensionTitle(r.dimension)}` : ""}
            </Text>
            <Text style={styles.panelTitle}>
              {r.problem || dimensionTitle(r.dimension || "improvement")}
            </Text>
            {r.why ? (
              <View style={styles.whyBox}>
                <Text style={styles.whyLabel}>Why it matters</Text>
                <Text style={styles.muted}>{r.why}</Text>
              </View>
            ) : null}
            <View style={styles.proposalBox}>
              <Text style={styles.whyLabel}>What to change</Text>
              <Text style={styles.body}>{r.action}</Text>
            </View>
            <Text style={styles.limit}>
              Edit facts yourself to accept — we never auto-write achievements or invent metrics.
            </Text>
            <View style={styles.actionRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss suggestion for this session"
                onPress={() => setDismissed((d) => ({ ...d, [key]: true }))}
                style={[styles.actionBtn, styles.rejectBtn]}
              >
                <Text style={styles.rejectLabel}>Dismiss</Text>
              </Pressable>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function SkillCard({
  skill,
  onConfirm,
  onReject,
  onMute,
  onUnmute,
  busyId,
  showActions,
  muted,
}: {
  skill: RiSkill;
  onConfirm?: (id: string) => void;
  onReject?: (id: string) => void;
  onMute?: (id: string) => void;
  onUnmute?: (id: string) => void;
  busyId?: string | null;
  showActions?: boolean;
  muted?: boolean;
}) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const evidence = evidencePreview(skill);
  const busy = busyId === skill.skill_id;
  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>{skill.display_name}</Text>
      {skill.note &&
      skill.note.trim().toLowerCase() !== "confidence is not proficiency" ? (
        <Text style={styles.limit}>{skill.note}</Text>
      ) : null}
      {skill.unmapped ? (
        <Text style={styles.muted}>Unmapped skill — kept as you wrote it.</Text>
      ) : null}
      {evidence.map((e) => (
        <Text key={e} style={styles.evidence}>
          “{e}”
        </Text>
      ))}
      <Text style={styles.muted}>
        Confidence is not proficiency
        {skill.max_evidence_confidence != null
          ? ` · evidence signal ${Math.round(skill.max_evidence_confidence * 100)}%`
          : ""}
      </Text>
      {skill.candidate_review === "confirmed" ? (
        <Text style={styles.muted}>Confirmed by you</Text>
      ) : null}
      {showActions &&
      skill.candidate_review !== "confirmed" &&
      skill.candidate_review !== "rejected" ? (
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Confirm ${skill.display_name}`}
            disabled={busy}
            onPress={() => onConfirm?.(skill.skill_id)}
            style={[styles.actionBtn, styles.confirmBtn]}
          >
            {busy ? <ActivityIndicator color={colors.jade} /> : <Text style={styles.confirmLabel}>Confirm</Text>}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reject ${skill.display_name}`}
            disabled={busy}
            onPress={() => onReject?.(skill.skill_id)}
            style={[styles.actionBtn, styles.rejectBtn]}
          >
            <Text style={styles.rejectLabel}>Reject</Text>
          </Pressable>
          {onMute ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Mute ${skill.display_name} — hides it, your resume is unchanged`}
              disabled={busy}
              onPress={() => onMute(skill.skill_id)}
              style={[styles.actionBtn, styles.rejectBtn]}
            >
              <Text style={styles.rejectLabel}>Mute</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {muted && onUnmute ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Show ${skill.display_name} again`}
          disabled={busy}
          onPress={() => onUnmute(skill.skill_id)}
          style={[styles.actionBtn, styles.rejectBtn]}
        >
          <Text style={styles.rejectLabel}>Show again</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function SkillGroups({
  groups,
  onConfirm,
  onReject,
  onMute,
  onUnmute,
  busyId,
}: {
  groups: Record<SkillGroupKey, RiSkill[]>;
  onConfirm: (id: string) => void;
  onReject: (id: string) => void;
  onMute?: (id: string) => void;
  onUnmute?: (id: string) => void;
  busyId: string | null;
}) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const order: SkillGroupKey[] = [
    "needs_review",
    "demonstrated_employment",
    "demonstrated_project",
    "claimed",
    "supported",
    "transferable",
    "rejected",
    "muted",
  ];
  const any = order.some((k) => groups[k].length > 0);
  if (!any) {
    return (
      <Text style={styles.emptyInline}>
        No skills extracted yet. Confirm roles, experience, and skills on your resume facts first.
      </Text>
    );
  }
  return (
    <View style={styles.stack}>
      {order.map((key) => {
        const list = groups[key];
        if (!list.length) return null;
        const showActions = key === "needs_review" || key === "transferable" || key === "claimed";
        return (
          <View key={key} style={styles.group}>
            <Text style={styles.groupTitle}>{SKILL_GROUP_LABELS[key]}</Text>
            {key === "supported" ? (
              <Text style={styles.limit}>
                Education or a certificate supports a topic — it does not prove hands-on competence.
              </Text>
            ) : null}
            {key === "transferable" ? (
              <Text style={styles.limit}>Inferred only. Confirm if true for you; reject if not.</Text>
            ) : null}
            {key === "claimed" ? (
              <Text style={styles.muted}>Listed on your resume but not yet evidenced in work bullets.</Text>
            ) : null}
            {key === "muted" ? (
              <Text style={styles.limit}>
                Hidden from your review list only. Your resume facts are unchanged.
              </Text>
            ) : null}
            {list.map((s) => (
              <SkillCard
                key={s.skill_id}
                skill={s}
                showActions={showActions}
                onConfirm={onConfirm}
                onReject={onReject}
                onMute={showActions ? onMute : undefined}
                onUnmute={onUnmute}
                muted={key === "muted"}
                busyId={busyId}
              />
            ))}
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  hero: {
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    padding: parseInt(space.card, 10),
    gap: 8,
    borderWidth: 1,
    borderColor: colors.line,
  },
  kicker: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    color: colors.jade,
  },
  score: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.display,
    color: colors.ink,
  },
  status: { fontSize: fontSizes.body, lineHeight: 22, color: colors.ink, fontWeight: "600" },
  measure: { fontSize: fontSizes.small, lineHeight: 19, color: colors.muted },
  meta: { fontSize: fontSizes.label, color: colors.muted },
  callout: {
    marginTop: 4,
    padding: 12,
    borderRadius: radii.button,
    backgroundColor: colors["tint-amber"],
    gap: 4,
  },
  calloutText: { fontSize: fontSizes.small, lineHeight: 19, color: colors["on-tint-amber"] },
  stack: { gap: 10 },
  group: { gap: 8 },
  groupTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.lead,
    color: colors.ink,
    marginTop: 4,
  },
  panel: {
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 6,
  },
  panelTitle: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  dimHead: { flexDirection: "row", justifyContent: "space-between", gap: 12, alignItems: "center" },
  dimScore: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: fontSizes.body, color: colors.ink },
  body: { fontSize: fontSizes.body, lineHeight: 20, color: colors.ink },
  muted: { fontSize: fontSizes.small, lineHeight: 18, color: colors.muted },
  tip: { fontSize: fontSizes.small, lineHeight: 19, color: colors["on-tint-green"] },
  limit: { fontSize: fontSizes.label, lineHeight: 17, color: colors.muted },
  evidence: { fontSize: fontSizes.small, lineHeight: 19, color: colors.muted, fontStyle: "italic" },
  emptyInline: { fontSize: fontSizes.body, lineHeight: 21, color: colors.muted },
  actions: { flexDirection: "row", gap: 8, marginTop: 6 },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  actionBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: radii.button,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  confirmBtn: {
    backgroundColor: colors["tint-green"],
    borderColor: colors["tint-green"],
  },
  rejectBtn: { backgroundColor: colors.surface, borderColor: colors.line },
  confirmLabel: { fontSize: fontSizes.body, fontWeight: "600", color: colors["on-tint-green"] },
  rejectLabel: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  pipeline: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4,
  },
  pipelineStep: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radii.tag,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  pipelineNum: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.label,
    color: colors.jade,
    fontWeight: "600",
  },
  pipelineLabel: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    color: colors.ink,
  },
  whyBox: {
    gap: 4,
    paddingTop: 4,
  },
  proposalBox: {
    gap: 4,
    marginTop: 2,
    padding: 10,
    borderRadius: radii.button,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
  },
  whyLabel: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.jade,
  },
});
