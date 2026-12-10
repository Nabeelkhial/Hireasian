/**
 * Apply prep — combines job-specific resume analysis + the tailored resume draft
 * so the apply screen can show real state. Nothing here gates the user:
 * any failure collapses to `unavailable` and the apply flow carries on.
 */

import { fetchJobResumeAnalysis, type JsriAnalysis } from "@/lib/jobs/resumeAnalysis";
import {
  createJobResumeDraft,
  type JobResumeVersion,
  type TailorSuggestion,
} from "@/lib/jobs/resumeTailoring";

export type ApplyPrepReadiness =
  | "ready"
  | "needs_clarification"
  | "insufficient"
  | "unknown"
  | "unavailable";

export type MandatoryGap = {
  requirement_id: string;
  display_name: string;
  classification?: string;
};

export type ApplyPrepStatus = "ready" | "partial" | "unavailable";

export type ApplyPrep = {
  status: ApplyPrepStatus;
  /** Evidence sufficiency for this job's required skills — not a hire chance. */
  readiness: ApplyPrepReadiness;
  mandatoryGaps: MandatoryGap[];
  /** Pending, un-muted tailoring suggestions. */
  pending: TailorSuggestion[];
  /** Pending suggestions that need a fact only the candidate can supply. */
  needsInput: TailorSuggestion[];
  resumeChoice: "master" | "version";
  versionId: string | null;
  /** True once the candidate accepted/edited at least one suggestion or approved the version. */
  tailored: boolean;
};

export const UNAVAILABLE_APPLY_PREP: ApplyPrep = {
  status: "unavailable",
  readiness: "unavailable",
  mandatoryGaps: [],
  pending: [],
  needsInput: [],
  resumeChoice: "master",
  versionId: null,
  tailored: false,
};

const GAP_CLASSES = new Set(["no_evidence_found", "ambiguous_or_conflicting"]);

function readinessFrom(analysis: JsriAnalysis | null): ApplyPrepReadiness {
  if (!analysis) return "unavailable";
  switch (analysis.application_readiness?.state) {
    case "enough_relevant_evidence":
      return "ready";
    case "needs_clarification":
      return "needs_clarification";
    case "insufficient_evidence":
      return "insufficient";
    default:
      return "unknown";
  }
}

function gapsFrom(analysis: JsriAnalysis | null): MandatoryGap[] {
  if (!analysis) return [];
  const out: MandatoryGap[] = [];
  const seen = new Set<string>();
  const add = (id: string, name: string | undefined, classification?: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    out.push({ requirement_id: id, display_name: name?.trim() || "Requirement", classification });
  };
  if (analysis.gaps?.length) {
    for (const g of analysis.gaps) {
      if (g.priority !== "mandatory") continue;
      if (g.kind && g.kind !== "skill") continue; // the UI calls these "required skills"; a city isn't one
      if (g.classification && !GAP_CLASSES.has(g.classification)) continue;
      add(g.requirement_id, g.display_name, g.classification);
    }
    return out;
  }
  for (const r of analysis.requirements ?? []) {
    if (r.priority !== "mandatory") continue;
    if (r.kind && r.kind !== "skill") continue;
    const cls = r.mapping?.classification;
    if (!cls || !GAP_CLASSES.has(cls)) continue;
    add(r.requirement_id, r.display_name ?? r.display_text, cls);
  }
  return out;
}

function pendingFrom(version: JobResumeVersion | null): TailorSuggestion[] {
  if (!version) return [];
  if (version.pending_suggestions) {
    return version.pending_suggestions.filter((s) => !s.muted);
  }
  return (version.suggestions ?? []).filter((s) => s.status === "pending" && !s.muted);
}

function isTailored(version: JobResumeVersion | null): boolean {
  if (!version) return false;
  if (version.status === "approved" || version.approved_at) return true;
  const decided = version.decided_suggestions ?? version.suggestions ?? [];
  return decided.some((s) => s.status === "accept" || s.status === "edit");
}

export function deriveApplyPrep(input: {
  analysis: JsriAnalysis | null;
  version: JobResumeVersion | null;
}): ApplyPrep {
  const { analysis, version } = input;
  if (!analysis && !version) return UNAVAILABLE_APPLY_PREP;
  const pending = pendingFrom(version);
  const tailored = isTailored(version);
  return {
    status: analysis && version ? "ready" : "partial",
    readiness: readinessFrom(analysis),
    mandatoryGaps: gapsFrom(analysis),
    pending,
    needsInput: pending.filter((s) => s.requires_input),
    resumeChoice: tailored && version ? "version" : "master",
    versionId: version?.version_id ?? null,
    tailored,
  };
}

/** Never throws — failures degrade to `unavailable` (or `partial`). */
export async function loadApplyPrep(jobId: string): Promise<ApplyPrep> {
  const [analysisRes, versionRes] = await Promise.allSettled([
    fetchJobResumeAnalysis(jobId),
    createJobResumeDraft(jobId),
  ]);
  return deriveApplyPrep({
    analysis: analysisRes.status === "fulfilled" ? analysisRes.value : null,
    version: versionRes.status === "fulfilled" ? versionRes.value : null,
  });
}
