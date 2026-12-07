/**
 * Resume Intelligence V2 — mobile API client + view-model helpers.
 * Uses authenticated /api/v1/me/resume-intelligence/v2* endpoints only.
 */

import { ApiError, apiDelete, apiGet, apiPost } from "@/lib/api";

export type RiEvidence = {
  evidence_id?: string;
  supporting_text?: string;
  classification?: string;
  source_type?: string;
  evidence_confidence?: number;
  note?: string;
};

export type RiSkill = {
  skill_id: string;
  display_name: string;
  bucket: string;
  classifications?: string[];
  evidence?: RiEvidence[];
  evidence_count?: number;
  max_evidence_confidence?: number;
  needs_review?: boolean;
  unmapped?: boolean;
  candidate_review?: string;
  note?: string;
};

export type RiInferred = {
  skill_id: string;
  display_name: string;
  bucket?: string;
  note?: string;
  supporting_demonstrated_skills?: string[];
  needs_review?: boolean;
};

export type RiDimension = {
  key: string;
  score: number | null;
  max: number;
  explanation: string;
  evidence_refs?: string[];
  recommendations?: string[];
  limitations?: string[];
  unavailable?: boolean;
};

export type RiRecommendation = {
  priority?: number;
  dimension?: string;
  problem?: string;
  why?: string;
  action?: string;
  requires_confirmation?: boolean;
};

export type RiQuality = {
  ruleset_version?: string;
  score: number | null;
  insufficient_evidence?: boolean;
  insufficient_reasons?: string[];
  dimensions?: RiDimension[];
  recommendations?: RiRecommendation[];
  limitations?: string[];
  weights?: Record<string, number>;
};

export type RiReviewItem = {
  type?: string;
  skill_id: string;
  display_name: string;
  bucket?: string;
  reason?: string;
};

export type RiAnalysis = {
  snapshot_id: string;
  candidate_id?: string;
  status?: string;
  created_at?: string | null;
  stored_at?: string | null;
  engine_version?: string;
  ruleset_version?: string;
  taxonomy_pack_version?: string;
  source_facts_revision?: string;
  resume_quality?: RiQuality;
  skills?: {
    skills?: RiSkill[];
    inferred_transferable?: RiInferred[];
    version?: string;
  };
  items_needing_review?: RiReviewItem[];
  /** Review items the candidate hid (display-only). */
  muted_items?: RiReviewItem[];
  skill_reviews?: Record<string, string>;
  parser_limitations?: string[];
  completeness_intel_1_0_note?: string;
};

type Envelope<T> = { data: T; note?: string; count?: number };

const BASE = "/api/v1/me/resume-intelligence/v2";

export function userFacingRiError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 403) {
      return "Sign in again to view resume insights.";
    }
    if (err.status >= 500) {
      return "We couldn’t analyse your resume right now. Try again in a moment.";
    }
    // Prefer short safe messages; avoid dumping internal detail blobs.
    if (err.message && err.message.length < 160 && !err.message.startsWith("HTTP ")) {
      return err.message;
    }
  }
  if (err instanceof TypeError) {
    return "Network issue. Check your connection and try again.";
  }
  return "Something went wrong loading resume insights.";
}

export async function fetchResumeIntelligence(opts?: {
  refresh?: boolean;
}): Promise<RiAnalysis> {
  const q = opts?.refresh ? "?refresh=true" : "";
  const res = await apiGet<Envelope<RiAnalysis>>(`${BASE}${q}`);
  return res.data;
}

/** Idempotent recompute — safe to call; server reuses matching snapshots. */
export async function analyzeResumeIntelligence(): Promise<RiAnalysis> {
  const res = await apiPost<Envelope<RiAnalysis>>(`${BASE}/analyze`, {});
  return res.data;
}

export async function reviewResumeSkill(
  skillId: string,
  decision: "confirm" | "reject",
): Promise<RiAnalysis> {
  const res = await apiPost<Envelope<RiAnalysis>>(`${BASE}/skills/review`, {
    skill_id: skillId,
    decision,
  });
  return res.data;
}

function itemMutePath(skillId: string) {
  return `${BASE}/items/${encodeURIComponent(skillId)}/mute`;
}

/** Hide a review item. Display-only — facts on your resume are untouched. */
export async function muteItem(skillId: string): Promise<RiAnalysis> {
  const res = await apiPost<Envelope<RiAnalysis>>(itemMutePath(skillId), {});
  return res.data;
}

export async function unmuteItem(skillId: string): Promise<RiAnalysis> {
  const res = await apiDelete<Envelope<RiAnalysis>>(itemMutePath(skillId));
  return res.data;
}

export type SkillGroupKey =
  | "demonstrated_employment"
  | "demonstrated_project"
  | "claimed"
  | "supported"
  | "transferable"
  | "needs_review"
  | "rejected"
  | "muted";

export const SKILL_GROUP_LABELS: Record<SkillGroupKey, string> = {
  demonstrated_employment: "Demonstrated in employment",
  demonstrated_project: "Demonstrated in projects",
  claimed: "Claimed on your resume",
  supported: "Supported by education or certification",
  transferable: "Transferable (inferred — not proven)",
  needs_review: "Needs your review",
  rejected: "Rejected by you",
  muted: "Hidden by you",
};

export function groupSkills(analysis: RiAnalysis | null): Record<SkillGroupKey, RiSkill[]> {
  const empty: Record<SkillGroupKey, RiSkill[]> = {
    demonstrated_employment: [],
    demonstrated_project: [],
    claimed: [],
    supported: [],
    transferable: [],
    needs_review: [],
    rejected: [],
    muted: [],
  };
  if (!analysis) return empty;

  const skills = analysis.skills?.skills ?? [];
  const reviewIds = new Set(
    (analysis.items_needing_review ?? [])
      .filter((i) => i.type !== "transferable")
      .map((i) => i.skill_id),
  );

  const mutedIds = new Set((analysis.muted_items ?? []).map((i) => i.skill_id));

  for (const s of skills) {
    if (mutedIds.has(s.skill_id) && s.bucket !== "rejected_by_candidate" && s.candidate_review !== "rejected") {
      empty.muted.push(s);
      continue;
    }
    if (s.bucket === "rejected_by_candidate" || s.candidate_review === "rejected") {
      empty.rejected.push(s);
      continue;
    }
    // Confirmed reviews leave the review queue even if the API still flags needs_review.
    const confirmed = s.candidate_review === "confirmed";
    const classes = s.classifications ?? [];
    if (s.bucket === "demonstrated") {
      if (classes.includes("demonstrated_project") && !classes.includes("demonstrated_employment")) {
        empty.demonstrated_project.push(s);
      } else {
        empty.demonstrated_employment.push(s);
      }
      continue;
    }
    if (s.bucket === "supported_not_demonstrated") {
      empty.supported.push(s);
      continue;
    }
    if (
      !confirmed &&
      (s.needs_review || reviewIds.has(s.skill_id) || s.bucket === "claimed")
    ) {
      if (s.needs_review || reviewIds.has(s.skill_id)) {
        empty.needs_review.push(s);
      } else {
        empty.claimed.push(s);
      }
      continue;
    }
    empty.claimed.push(s);
  }

  for (const inf of analysis.skills?.inferred_transferable ?? []) {
    if (mutedIds.has(inf.skill_id)) {
      empty.muted.push({
        skill_id: inf.skill_id,
        display_name: inf.display_name,
        bucket: "transferable_inferred",
        note: inf.note,
        evidence: [],
      });
      continue;
    }
    empty.transferable.push({
      skill_id: inf.skill_id,
      display_name: inf.display_name,
      bucket: "transferable_inferred",
      note: inf.note,
      needs_review: true,
      evidence: [],
    });
  }

  return empty;
}

export function formatScoreLabel(score: number | null | undefined, insufficient?: boolean): string {
  if (score == null || Number.isNaN(score)) {
    return insufficient ? "Not enough information" : "Not scored yet";
  }
  return `${Math.round(score)} / 100`;
}

export function scoreStatus(
  score: number | null | undefined,
  insufficient?: boolean,
): "insufficient" | "unscored" | "developing" | "solid" | "strong" {
  if (insufficient || score == null) return insufficient ? "insufficient" : "unscored";
  if (score < 40) return "developing";
  if (score < 70) return "solid";
  return "strong";
}

export function dimensionTitle(key: string): string {
  return key
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function formatAnalyzedAt(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Prioritised improvement list from API only — never invent actions. */
export function prioritisedRecommendations(analysis: RiAnalysis | null): RiRecommendation[] {
  if (!analysis?.resume_quality) return [];
  const fromTop = [...(analysis.resume_quality.recommendations ?? [])];
  if (fromTop.length) {
    return fromTop
      .filter((r) => typeof r.action === "string" && r.action.trim().length > 0)
      .sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99))
      .slice(0, 8);
  }
  // Fall back to dimension recommendations already returned by the engine.
  const fromDims: RiRecommendation[] = [];
  let p = 1;
  for (const d of analysis.resume_quality.dimensions ?? []) {
    for (const action of d.recommendations ?? []) {
      if (!action.trim()) continue;
      fromDims.push({
        priority: p++,
        dimension: d.key,
        problem: dimensionTitle(d.key),
        why: d.explanation,
        action,
        requires_confirmation: true,
      });
    }
  }
  return fromDims.slice(0, 8);
}

export function evidencePreview(skill: RiSkill, max = 2): string[] {
  return (skill.evidence ?? [])
    .map((e) => (e.supporting_text || "").trim())
    .filter(Boolean)
    .slice(0, max);
}
