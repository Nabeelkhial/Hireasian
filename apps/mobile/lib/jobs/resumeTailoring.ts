/**
 * Job-specific resume tailoring (tailor-1.0.0) — candidate-controlled versions.
 */

import { ApiError, apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import type { DiffToken } from "@/lib/jobs/diffTokens";

export type TailorSuggestion = {
  suggestion_id: string;
  kind?: string;
  title?: string;
  path?: string;
  requirement_id?: string;
  original_text?: string;
  proposed_text?: string;
  why?: string;
  requires_input?: boolean;
  input_prompt?: string;
  status?: string;
  candidate_decision?: string;
  final_text?: string;
  edited_text?: string;
  jsri_grounded?: boolean;
  diff_tokens?: DiffToken[];
  final_diff_tokens?: DiffToken[];
  /** Display-only hide; does not change the resume. */
  muted?: boolean;
};

export type JobResumeVersion = {
  version_id: string;
  candidate_id?: string;
  job_id?: string;
  jsri_snapshot_id?: string | null;
  status: string;
  label?: string;
  tailoring_engine_version?: string;
  suggestion_ruleset_version?: string;
  document?: Record<string, unknown>;
  markdown?: string | null;
  suggestions?: TailorSuggestion[];
  pending_suggestions?: TailorSuggestion[];
  muted_suggestions?: TailorSuggestion[];
  decided_suggestions?: TailorSuggestion[];
  counts?: { pending?: number; decided?: number; muted?: number };
  decisions?: Record<string, string>;
  change_history?: Array<Record<string, unknown>>;
  created_at?: string | null;
  updated_at?: string | null;
  approved_at?: string | null;
  note?: string;
};

type Envelope<T> = { data: T; note?: string; count?: number };

function base(jobId: string) {
  return `/api/v1/jobs/${jobId}/resume-versions`;
}

export function userFacingTailorError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 403) {
      return "Sign in again to tailor your resume for this job.";
    }
    if (err.status === 410) {
      return "This job is no longer open.";
    }
    if (err.status === 404) {
      return "Resume version or job not found.";
    }
    if (err.status === 422) {
      if (err.message && err.message.length < 200 && !err.message.startsWith("HTTP ")) {
        return err.message;
      }
      return "That change was rejected — we only allow edits grounded in your resume facts.";
    }
    if (err.status >= 500) {
      return "We couldn’t tailor your resume right now. Try again in a moment.";
    }
    if (err.message && err.message.length < 160 && !err.message.startsWith("HTTP ")) {
      return err.message;
    }
  }
  if (err instanceof TypeError) {
    return "Network issue. Check your connection and try again.";
  }
  return "Something went wrong with resume tailoring.";
}

export async function createJobResumeDraft(
  jobId: string,
  opts?: { forceNew?: boolean },
): Promise<JobResumeVersion> {
  const res = await apiPost<Envelope<JobResumeVersion>>(base(jobId), {
    force_new: Boolean(opts?.forceNew),
  });
  return res.data;
}

export async function listJobResumeVersions(jobId: string): Promise<JobResumeVersion[]> {
  const res = await apiGet<Envelope<JobResumeVersion[]>>(base(jobId));
  return res.data;
}

export async function fetchJobResumeVersion(
  jobId: string,
  versionId: string,
): Promise<JobResumeVersion> {
  const res = await apiGet<Envelope<JobResumeVersion>>(
    `${base(jobId)}/${encodeURIComponent(versionId)}`,
  );
  return res.data;
}

export async function decideTailorSuggestion(
  jobId: string,
  versionId: string,
  suggestionId: string,
  decision: "accept" | "reject" | "edit",
  editedText?: string,
): Promise<JobResumeVersion> {
  const res = await apiPost<Envelope<JobResumeVersion>>(
    `${base(jobId)}/${encodeURIComponent(versionId)}/suggestions/${encodeURIComponent(suggestionId)}/decision`,
    { decision, edited_text: editedText ?? null },
  );
  return res.data;
}

function suggestionMutePath(jobId: string, versionId: string, suggestionId: string) {
  return `${base(jobId)}/${encodeURIComponent(versionId)}/suggestions/${encodeURIComponent(suggestionId)}/mute`;
}

/** Hide a pending suggestion from the list. Display-only — nothing is accepted or rejected. */
export async function muteTailorSuggestion(
  jobId: string,
  versionId: string,
  suggestionId: string,
): Promise<JobResumeVersion> {
  const res = await apiPost<Envelope<JobResumeVersion>>(
    suggestionMutePath(jobId, versionId, suggestionId),
    {},
  );
  return res.data;
}

export async function unmuteTailorSuggestion(
  jobId: string,
  versionId: string,
  suggestionId: string,
): Promise<JobResumeVersion> {
  const res = await apiDelete<Envelope<JobResumeVersion>>(
    suggestionMutePath(jobId, versionId, suggestionId),
  );
  return res.data;
}

export async function approveJobResumeVersion(
  jobId: string,
  versionId: string,
): Promise<JobResumeVersion> {
  const res = await apiPost<Envelope<JobResumeVersion>>(
    `${base(jobId)}/${encodeURIComponent(versionId)}/approve`,
    {},
  );
  return res.data;
}

export async function associateApplicationResumeVersion(
  applicationId: string,
  opts: { resumeVersionId?: string | null; useMaster?: boolean },
): Promise<{ data: { id: string; package: Record<string, unknown> }; note?: string }> {
  return apiPut(`/api/v1/applications/${applicationId}/resume-version`, {
    resume_version_id: opts.resumeVersionId ?? null,
    use_master: Boolean(opts.useMaster),
  });
}

export function exportPath(jobId: string, versionId: string, format: "pdf" | "md" | "html" = "pdf") {
  return `${base(jobId)}/${encodeURIComponent(versionId)}/export?format=${format}`;
}

export function previewPath(jobId: string, versionId: string) {
  return `${base(jobId)}/${encodeURIComponent(versionId)}/preview`;
}
