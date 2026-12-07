import { apiGet, apiPost, apiPut } from "@/lib/api";

export type ConsentPayload = {
  channels: string[];
  resume_and_profile_usage: boolean;
  permitted_job_categories: string[];
  permitted_locations: string[];
  salary_preferences: Record<string, unknown>;
  work_authorization_instructions: string;
  daily_limit: number;
  monthly_limit: number;
  answer_generation_authorized: boolean;
  browser_automation_authorized: boolean;
  enable_autonomous_mode: boolean;
};

export type ConsentState = {
  data: {
    id: string;
    active: boolean;
    consent_version: string;
    terms_version: string;
    granted_at: string | null;
    revoked_at: string | null;
    channels: string[];
    daily_limit: number;
    monthly_limit: number;
    work_authorization_instructions: string;
    answer_generation_authorized: boolean;
    browser_automation_authorized: boolean;
    permitted_locations: string[];
    permitted_job_categories: string[];
    salary_preferences: Record<string, unknown>;
  } | null;
  application_mode: string;
  paused: boolean;
};

export type ApplicationAttempt = {
  id: string;
  attempt_no: number;
  adapter_id: string;
  status: string;
  error_class?: string | null;
  error_detail?: string | null;
  provider_reference?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
};

export type Campaign = {
  id: string;
  name: string;
  status: string;
  filters: Record<string, unknown>;
  daily_limit: number;
  monthly_limit: number;
  paused_at?: string | null;
};

export type QueueItem = {
  id: string;
  job_id: string;
  job?: {
    title?: string | null;
    company_name?: string | null;
    location?: string | null;
    ownership?: string | null;
    source?: string | null;
  };
  status: string;
  adapter_id?: string | null;
  submission_channel?: string;
  provider_reference?: string | null;
  candidate_action?: string;
  confirmed?: boolean;
  match?: {
    overall_score?: number | null;
    skills_matched?: string[];
    skills_missing?: string[];
    data_limitations?: string[];
  } | null;
  resume_snapshot?: Record<string, unknown>;
  policy_result?: Record<string, unknown>;
  execution?: Record<string, unknown>;
  updated_at?: string | null;
  attempts?: ApplicationAttempt[];
  attempt_count?: number;
};

export async function fetchConsent(): Promise<ConsentState> {
  return apiGet<ConsentState>("/api/v1/autonomous-apply/consent");
}

export async function putConsent(body: ConsentPayload): Promise<ConsentState> {
  return apiPut<ConsentState>("/api/v1/autonomous-apply/consent", body);
}

export async function revokeConsent(): Promise<{ data: ConsentState["data"]; cancelled_pending: number }> {
  return apiPost("/api/v1/autonomous-apply/consent/revoke", {});
}

export async function setPreferences(application_mode: "assisted" | "autonomous") {
  return apiPut("/api/v1/autonomous-apply/preferences", { application_mode });
}

export async function pauseAutonomous() {
  return apiPost("/api/v1/autonomous-apply/pause", {});
}

export async function resumeAutonomous() {
  return apiPost("/api/v1/autonomous-apply/resume", {});
}

export async function fetchQueue(): Promise<{
  data: QueueItem[];
  paused: boolean;
  application_mode: string;
}> {
  return apiGet("/api/v1/autonomous-apply/queue");
}

export async function cancelApplication(id: string) {
  return apiPost(`/api/v1/autonomous-apply/applications/${id}/cancel`, {});
}

export async function fetchCampaigns(): Promise<{ data: Campaign[] }> {
  return apiGet("/api/v1/autonomous-apply/campaigns");
}

export async function createCampaign(body: {
  name: string;
  filters?: Record<string, unknown>;
  daily_limit?: number;
  monthly_limit?: number;
}) {
  return apiPost("/api/v1/autonomous-apply/campaigns", {
    name: body.name,
    filters: body.filters || {},
    daily_limit: body.daily_limit ?? 5,
    monthly_limit: body.monthly_limit ?? 40,
  });
}

export async function pauseCampaign(campaignId: string) {
  return apiPost(`/api/v1/autonomous-apply/campaigns/${campaignId}/pause`, {});
}

export async function resumeCampaign(campaignId: string) {
  return apiPost(`/api/v1/autonomous-apply/campaigns/${campaignId}/resume`, {});
}

export async function fetchCapabilities(): Promise<{
  data: Array<{
    adapter_id: string;
    provider: string;
    submission: boolean;
    notes?: string;
  }>;
  note?: string;
}> {
  return apiGet("/api/v1/autonomous-apply/capabilities");
}
