/**
 * Job-Specific Resume Intelligence (rj-2.0.0) — mobile client.
 * Separate from match-1.0 fit scores.
 */

import { ApiError, apiDelete, apiGet, apiPost } from "@/lib/api";

export type JsriMapping = {
  classification?: string;
  relationship_type?: string;
  explanation?: string;
  confidence?: number;
  candidate_evidence?: Array<{
    evidence_id?: string;
    supporting_text?: string;
    source_type?: string;
    classification?: string;
  }>;
  note?: string;
};

export type JsriRequirement = {
  requirement_id: string;
  kind?: string;
  priority?: string;
  display_name?: string;
  display_text?: string;
  original_text?: string;
  skill_id?: string | null;
  mapping?: JsriMapping;
};

export type JsriCoverageBlock = {
  denominator?: number;
  counts?: Record<string, number>;
  demonstrated_fraction?: number | null;
  claimed_fraction?: number | null;
  partial_fraction?: number | null;
  transferable_fraction?: number | null;
  not_evidenced_fraction?: number | null;
  note?: string;
};

export type JsriAnalysis = {
  snapshot_id: string;
  job_id?: string;
  job_analysis_version?: string;
  engine_version?: string;
  overall_jsri_score?: null;
  match_1_0?: {
    algorithm_version?: string;
    overall_score?: number | null;
    data_limitations?: string[];
    note?: string;
  };
  requirement_coverage?: {
    version?: string;
    overall_jsri_score?: null;
    mandatory?: JsriCoverageBlock;
    preferred?: JsriCoverageBlock;
    mandatory_skills?: JsriCoverageBlock;
    preferred_skills?: JsriCoverageBlock;
    disclaimer?: string;
  };
  requirements?: JsriRequirement[];
  gaps?: Array<{
    requirement_id: string;
    display_name?: string;
    priority?: string;
    /** skill | location | eligibility | ... */
    kind?: string;
    classification?: string;
    explanation?: string;
  }>;
  evidence_strength?: {
    strongest_supporting?: Array<{
      requirement_id: string;
      display_name?: string;
      classification?: string;
      explanation?: string;
    }>;
  };
  improvements?: Array<{
    improvement_id: string;
    requirement_id?: string;
    kind?: string;
    title?: string;
    action?: string;
    why?: string;
    candidate_decision?: string;
    /** Display-only hide; does not change the resume. */
    muted?: boolean;
    note?: string;
  }>;
  improvement_muted_ids?: string[];
  application_readiness?: {
    state?: string;
    reasons?: string[];
    note?: string;
  };
  limitations?: string[];
  improvement_decisions?: Record<string, string>;
};

type Envelope<T> = { data: T; note?: string; count?: number };

function base(jobId: string) {
  return `/api/v1/jobs/${jobId}/resume-analysis/v2`;
}

export function userFacingJsriError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 403) {
      return "Sign in again to analyse your resume for this job.";
    }
    if (err.status === 410) {
      return "This job is no longer open.";
    }
    if (err.status === 404) {
      return "Job not found.";
    }
    if (err.status >= 500) {
      return "We couldn’t analyse your resume for this job right now. Try again in a moment.";
    }
    if (err.message && err.message.length < 160 && !err.message.startsWith("HTTP ")) {
      return err.message;
    }
  }
  if (err instanceof TypeError) {
    return "Network issue. Check your connection and try again.";
  }
  return "Something went wrong loading resume analysis for this job.";
}

export async function fetchJobResumeAnalysis(
  jobId: string,
  opts?: { refresh?: boolean },
): Promise<JsriAnalysis> {
  const q = opts?.refresh ? "?refresh=true" : "";
  const res = await apiGet<Envelope<JsriAnalysis>>(`${base(jobId)}${q}`);
  return res.data;
}

export async function analyzeJobResume(jobId: string): Promise<JsriAnalysis> {
  const res = await apiPost<Envelope<JsriAnalysis>>(`${base(jobId)}/analyze`, {});
  return res.data;
}

export async function decideImprovement(
  jobId: string,
  improvementId: string,
  decision: "accept" | "reject" | "edit",
): Promise<JsriAnalysis> {
  const res = await apiPost<Envelope<JsriAnalysis>>(
    `${base(jobId)}/improvements/${encodeURIComponent(improvementId)}/decision`,
    { decision },
  );
  return res.data;
}

function improvementMutePath(jobId: string, improvementId: string) {
  return `${base(jobId)}/improvements/${encodeURIComponent(improvementId)}/mute`;
}

export async function muteImprovement(jobId: string, improvementId: string): Promise<JsriAnalysis> {
  const res = await apiPost<Envelope<JsriAnalysis>>(improvementMutePath(jobId, improvementId), {});
  return res.data;
}

export async function unmuteImprovement(jobId: string, improvementId: string): Promise<JsriAnalysis> {
  const res = await apiDelete<Envelope<JsriAnalysis>>(improvementMutePath(jobId, improvementId));
  return res.data;
}

export function formatCoverageFraction(value: number | null | undefined, denom?: number): string {
  if (value == null || denom === 0) {
    return "Not enough structured requirements";
  }
  return `${Math.round(value * 100)}%`;
}

export function classificationLabel(cls: string | undefined): string {
  switch (cls) {
    case "demonstrated_employment":
      return "Demonstrated in employment";
    case "demonstrated_project":
      return "Demonstrated in projects";
    case "explicitly_claimed":
      return "Claimed only";
    case "supported_education":
      return "Supported by education";
    case "supported_certification":
      return "Supported by certification";
    case "transferable_evidence":
      return "Transferable evidence";
    case "partial_evidence":
      return "Partial evidence";
    case "ambiguous_or_conflicting":
      return "Ambiguous";
    case "no_evidence_found":
      return "No evidence found";
    default:
      return cls?.replace(/_/g, " ") || "Unknown";
  }
}

export function groupRequirements(reqs: JsriRequirement[] | undefined): Record<string, JsriRequirement[]> {
  const groups: Record<string, JsriRequirement[]> = {
    demonstrated: [],
    claimed: [],
    partial: [],
    transferable: [],
    not_evidenced: [],
    other: [],
  };
  for (const r of reqs || []) {
    const cls = r.mapping?.classification;
    if (cls === "demonstrated_employment" || cls === "demonstrated_project") {
      groups.demonstrated.push(r);
    } else if (cls === "explicitly_claimed") {
      groups.claimed.push(r);
    } else if (
      cls === "partial_evidence" ||
      cls === "supported_education" ||
      cls === "supported_certification"
    ) {
      groups.partial.push(r);
    } else if (cls === "transferable_evidence") {
      groups.transferable.push(r);
    } else if (cls === "no_evidence_found" || cls === "ambiguous_or_conflicting") {
      groups.not_evidenced.push(r);
    } else {
      groups.other.push(r);
    }
  }
  return groups;
}

export type PriorityBucketKey = "critical" | "bonus" | "nice";

export const PRIORITY_BUCKET_LABELS: Record<PriorityBucketKey, string> = {
  critical: "Critical",
  bonus: "Bonus",
  nice: "Nice to have",
};

const MISSING_CLASSES = new Set(["no_evidence_found", "ambiguous_or_conflicting"]);

export function isMissingRequirement(r: JsriRequirement): boolean {
  const cls = r.mapping?.classification;
  return Boolean(cls && MISSING_CLASSES.has(cls));
}

/**
 * Bucket requirements by the posting's own priority:
 * mandatory → Critical, preferred → Bonus, anything else (responsibility, unknown) → Nice.
 */
export function bucketByPriority(
  reqs: JsriRequirement[] | undefined,
): Record<PriorityBucketKey, JsriRequirement[]> {
  const out: Record<PriorityBucketKey, JsriRequirement[]> = { critical: [], bonus: [], nice: [] };
  for (const r of reqs ?? []) {
    if (r.priority === "mandatory") out.critical.push(r);
    else if (r.priority === "preferred") out.bonus.push(r);
    else out.nice.push(r);
  }
  return out;
}

/** Keyword coverage = demonstrated + claimed share of the requirement set. Not a hire chance. */
export function currentKeywordCoverage(block: JsriCoverageBlock | undefined): number | null {
  if (!block || !block.denominator) return null;
  if (block.demonstrated_fraction == null && block.claimed_fraction == null) return null;
  return Math.min(1, (block.demonstrated_fraction ?? 0) + (block.claimed_fraction ?? 0));
}

/**
 * Coverage if the candidate adds real evidence for `extraEvidenced` items they said they have.
 * Purely arithmetic on the existing denominator; never invents requirements.
 */
export function projectedKeywordCoverage(
  block: JsriCoverageBlock | undefined,
  extraEvidenced: number,
): number | null {
  const cur = currentKeywordCoverage(block);
  if (cur == null || !block?.denominator) return null;
  return Math.min(1, cur + Math.max(0, extraEvidenced) / block.denominator);
}
