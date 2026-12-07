/**
 * Career Potential Intelligence (cp-2.0.0) — mobile client.
 * Separate from match-1.0, RQ, JSRI, and the AI Career chat assistant.
 */

import { ApiError, apiGet, apiPatch, apiPost } from "@/lib/api";

export type CpiSkill = {
  skill_id: string;
  display_name?: string;
  classification?: string;
  note?: string | null;
};

export type CpiPathway = {
  pathway_id: string;
  kind?: string;
  to_occupation_name?: string;
  from_occupation_names?: string[];
  why_relevant?: string;
  readiness?: {
    state?: string;
    summary?: string;
    overall_employability_score?: null;
    disclaimer?: string;
    mandatory?: { missing?: Array<{ display_name?: string }> };
  };
  development_recommendations?: Array<{
    recommendation_id: string;
    objective?: string;
    why?: string;
    suggested_actions?: string[];
  }>;
  missing_or_unverified?: Array<{ display_name?: string; status?: string }>;
  note?: string;
};

export type CpiAnalysis = {
  snapshot_id: string;
  engine_version?: string;
  stored_at?: string | null;
  overall_employability_score?: null;
  career_profile?: {
    current_occupations?: Array<{ name?: string; note?: string }>;
    demonstrated_skills?: CpiSkill[];
    claimed_skills?: CpiSkill[];
    transferable_skills?: CpiSkill[];
    seniority_evidence?: { note?: string; title_alone_insufficient?: boolean };
    limitations?: string[];
  };
  pathways?: CpiPathway[];
  pathway_index?: Record<string, string[]>;
  disclaimers?: string[];
};

export type CpiPlan = {
  plan_id: string;
  pathway_id: string;
  title?: string;
  status?: string;
  horizon?: string;
  body?: {
    goals?: unknown[];
    milestones?: Array<{
      milestone_id: string;
      title: string;
      status?: string;
      due?: string | null;
    }>;
    activities?: unknown[];
  };
  revision_history?: Array<Record<string, unknown>>;
  note?: string;
};

type Envelope<T> = { data: T; note?: string; count?: number };

const base = "/api/v1/me/career-potential/v2";

export function userFacingCpiError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 403) {
      return "Sign in again to view career potential.";
    }
    if (err.status >= 500) {
      return "We couldn’t load career potential right now. Try again shortly.";
    }
    if (err.message && err.message.length < 160 && !err.message.startsWith("HTTP ")) {
      return err.message;
    }
  }
  if (err instanceof TypeError) {
    return "Network issue. Check your connection and try again.";
  }
  return "Something went wrong loading Career Potential.";
}

export async function fetchCareerPotential(opts?: { refresh?: boolean }): Promise<CpiAnalysis> {
  const q = opts?.refresh ? "?refresh=true" : "";
  const res = await apiGet<Envelope<CpiAnalysis>>(`${base}${q}`);
  return res.data;
}

export async function analyzeCareerPotential(): Promise<CpiAnalysis> {
  const res = await apiPost<Envelope<CpiAnalysis>>(`${base}/analyze`, {});
  return res.data;
}

export async function fetchCpiSnapshots(): Promise<CpiAnalysis[]> {
  const res = await apiGet<Envelope<CpiAnalysis[]>>(`${base}/snapshots`);
  return res.data;
}

export async function fetchPathway(pathwayId: string): Promise<CpiPathway> {
  const res = await apiGet<Envelope<CpiPathway>>(
    `${base}/pathways/${encodeURIComponent(pathwayId)}`,
  );
  return res.data;
}

export async function createPlan(input: {
  pathway_id: string;
  title?: string;
  horizon?: "short" | "medium" | "long";
  snapshot_id?: string;
}): Promise<CpiPlan> {
  const res = await apiPost<Envelope<CpiPlan>>(`${base}/plans`, input);
  return res.data;
}

export async function listPlans(): Promise<CpiPlan[]> {
  const res = await apiGet<Envelope<CpiPlan[]>>(`${base}/plans`);
  return res.data;
}

export async function fetchPlan(planId: string): Promise<CpiPlan> {
  const res = await apiGet<Envelope<CpiPlan>>(`${base}/plans/${encodeURIComponent(planId)}`);
  return res.data;
}

export async function patchPlan(
  planId: string,
  body: Record<string, unknown>,
): Promise<CpiPlan> {
  const res = await apiPatch<Envelope<CpiPlan>>(
    `${base}/plans/${encodeURIComponent(planId)}`,
    body,
  );
  return res.data;
}

export async function addMilestone(
  planId: string,
  title: string,
): Promise<CpiPlan> {
  const res = await apiPost<Envelope<CpiPlan>>(
    `${base}/plans/${encodeURIComponent(planId)}/milestones`,
    { title },
  );
  return res.data;
}

export function readinessLabel(state?: string): string {
  switch (state) {
    case "strong_evidence_overlap":
      return "Strong evidence overlap";
    case "claimed_overlap":
      return "Claimed overlap";
    case "partial_overlap":
      return "Partial overlap";
    case "exploratory":
      return "Exploratory";
    case "early_stage":
      return "Early stage";
    default:
      return state?.replace(/_/g, " ") || "Unknown";
  }
}

export function kindLabel(kind?: string): string {
  switch (kind) {
    case "vertical":
      return "Vertical progression";
    case "adjacent":
      return "Adjacent transition";
    case "cross_domain":
      return "Cross-domain transition";
    default:
      return kind || "Pathway";
  }
}
