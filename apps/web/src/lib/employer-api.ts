import {
  type AuthPayload,
  type EmployerOrganization,
  type EmployerUser,
  getEmployerOrgId,
  getEmployerToken,
} from "./employer-auth";

const API_BASE =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL) ||
  "http://localhost:8000";

export class EmployerApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

async function parseError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: string | { msg?: string }[] };
    if (typeof body.detail === "string") return body.detail;
    if (Array.isArray(body.detail)) {
      return body.detail.map((d) => d.msg ?? JSON.stringify(d)).join("; ");
    }
    return res.statusText || "Request failed";
  } catch {
    return res.statusText || "Request failed";
  }
}

export async function employerFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const token = getEmployerToken();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (!(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}/api/v1/employer${path}`, {
    ...init,
    headers,
  });

  if (res.status === 401) {
    throw new EmployerApiError(401, "Session expired — sign in again");
  }

  if (!res.ok) {
    throw new EmployerApiError(res.status, await parseError(res));
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export type EmployerJob = {
  id: string;
  title: string;
  company_name: string;
  ownership: string;
  posting_status: string;
  is_active: boolean;
  location: string | null;
  country_code: string | null;
  workplace_type: string | null;
  employment_type: string | null;
  seniority: string | null;
  skills: string[] | null;
  preferred_skills: string[] | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  description_text: string | null;
  responsibilities: string[] | null;
  qualifications: string[] | null;
  benefits: string[] | null;
  application_method: string | null;
  apply_url: string | null;
  closing_date: string | null;
  organization_id: string | null;
  source: string | null;
};

export type AtsApplication = {
  id: string;
  job_id: string;
  candidate_id: string;
  stage: string;
  tags: string[] | null;
  notes: { id: string; text: string; author_id: string; at: string }[] | null;
  resume_unlocked: boolean;
  fit_snapshot: Record<string, unknown> | null;
  created_at: string | null;
  candidate_summary?: {
    seniority?: string;
    skills?: string[];
    roles?: string[];
    completeness?: number;
  };
  candidate?: {
    first: string;
    last: string;
    email: string;
    resume_status: string;
  };
};

export type TalentResult = {
  candidate_id: string;
  skills: string[];
  seniority: string | null;
  roles: string[];
  preferred_cities: string[];
  completeness: number | null;
  fit_score?: number;
  skills_matched?: string[];
  skills_missing?: string[];
  explanation?: Record<string, unknown>;
};

export type AnalyticsData = {
  event_counts: Record<string, number>;
  pipeline_stages: Record<string, number>;
  rates: Record<string, number>;
  privacy: string;
};

export type AuditEntry = {
  id: string;
  action: string;
  actor_user_id: string | null;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string | null;
};

export type EmployerMessage = {
  id: string;
  subject: string | null;
  body: string;
  channel: string;
  delivery_status: string;
  created_at: string | null;
  candidate_id: string;
};

export function orgPath(segment: string, orgId?: string | null): string {
  const id = orgId ?? getEmployerOrgId();
  if (!id) throw new EmployerApiError(400, "No organization selected");
  return `/orgs/${id}${segment}`;
}

export async function registerEmployer(body: {
  email: string;
  password: string;
  first?: string;
  last?: string;
  company_name: string;
  website?: string;
  industry?: string;
}): Promise<AuthPayload> {
  return employerFetch<AuthPayload>("/auth/register", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function loginEmployer(body: {
  email: string;
  password: string;
}): Promise<AuthPayload> {
  return employerFetch<AuthPayload>("/auth/login", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function getEmployerMe(): Promise<{
  employer_user: EmployerUser;
  organizations: EmployerOrganization[];
}> {
  return employerFetch("/me");
}

export async function getOrg(orgId?: string): Promise<{ data: EmployerOrganization }> {
  return employerFetch(orgPath("", orgId));
}

export type OrgUpdateBody = {
  name?: string;
  website?: string | null;
  industry?: string | null;
  company_size?: string | null;
  headquarters?: string | null;
  logo_url?: string | null;
  description?: string | null;
};

export async function patchOrg(
  body: OrgUpdateBody,
  orgId?: string,
): Promise<{ data: EmployerOrganization }> {
  return employerFetch(orgPath("", orgId), {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function requestVerification(orgId?: string) {
  return employerFetch<{ data: EmployerOrganization; note?: string }>(
    orgPath("/verification-request", orgId),
    { method: "POST", body: "{}" },
  );
}

export async function listJobs(orgId?: string): Promise<{ data: EmployerJob[]; meta: { count: number } }> {
  return employerFetch(orgPath("/jobs", orgId));
}

export async function getJobById(jobId: string, orgId?: string): Promise<EmployerJob | null> {
  const { data } = await listJobs(orgId);
  return data.find((j) => j.id === jobId) ?? null;
}

export async function createJob(
  body: Partial<EmployerJob> & { title: string },
  orgId?: string,
): Promise<{ data: EmployerJob }> {
  return employerFetch(orgPath("/jobs", orgId), {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function updateJob(
  jobId: string,
  body: Partial<EmployerJob> & { title: string },
  orgId?: string,
): Promise<{ data: EmployerJob }> {
  return employerFetch(orgPath(`/jobs/${jobId}`, orgId), {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export type JobLifecycleAction =
  | "publish"
  | "pause"
  | "close"
  | "archive"
  | "reopen"
  | "duplicate";

export async function jobAction(
  jobId: string,
  action: JobLifecycleAction,
  orgId?: string,
): Promise<{ data: EmployerJob; note?: string }> {
  return employerFetch(orgPath(`/jobs/${jobId}/${action}`, orgId), {
    method: "POST",
    body: "{}",
  });
}

export async function listApplicants(
  jobId: string,
  orgId?: string,
): Promise<{ data: AtsApplication[]; meta: { count: number } }> {
  return employerFetch(orgPath(`/jobs/${jobId}/applicants`, orgId));
}

export async function findAtsApplication(
  atsId: string,
  orgId?: string,
): Promise<{ application: AtsApplication; job: EmployerJob } | null> {
  const { data: jobs } = await listJobs(orgId);
  for (const job of jobs) {
    const { data: apps } = await listApplicants(job.id, orgId);
    const hit = apps.find((a) => a.id === atsId);
    if (hit) return { application: hit, job };
  }
  return null;
}

export async function updateAtsStage(
  atsId: string,
  stage: string,
  note?: string,
  orgId?: string,
): Promise<{ data: AtsApplication }> {
  return employerFetch(orgPath(`/ats/${atsId}/stage`, orgId), {
    method: "PATCH",
    body: JSON.stringify({ stage, note }),
  });
}

export async function addAtsNote(
  atsId: string,
  text: string,
  orgId?: string,
): Promise<{ data: AtsApplication }> {
  return employerFetch(orgPath(`/ats/${atsId}/notes`, orgId), {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}

export async function setAtsTags(
  atsId: string,
  tags: string[],
  orgId?: string,
): Promise<{ data: AtsApplication }> {
  return employerFetch(orgPath(`/ats/${atsId}/tags`, orgId), {
    method: "POST",
    body: JSON.stringify({ tags }),
  });
}

export async function searchTalent(
  params: Record<string, string | number | undefined>,
  orgId?: string,
): Promise<{ data: TalentResult[]; meta: Record<string, unknown> }> {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  });
  const q = qs.toString() ? `?${qs}` : "";
  return employerFetch(orgPath(`/talent${q}`, orgId));
}

export async function runAssistant(
  body: {
    task: string;
    job_id?: string;
    candidate_ids?: string[];
    prompt?: string;
  },
  orgId?: string,
): Promise<{ data: { answer: string; evidence: string[]; disclaimer: string } }> {
  return employerFetch(orgPath("/assistant", orgId), {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function getAnalytics(
  jobId?: string,
  orgId?: string,
): Promise<{ data: AnalyticsData }> {
  const q = jobId ? `?job_id=${jobId}` : "";
  return employerFetch(orgPath(`/analytics${q}`, orgId));
}

export async function fetchOrgActivation(orgId?: string): Promise<{
  data: {
    organization_id: string;
    verification_status: string;
    next_step: string | null;
    steps: { id: string; label: string; done: boolean; guidance?: string | null }[];
  };
}> {
  // Activation lives under /marketplace, not /employer
  const token = getEmployerToken();
  const id = orgId ?? getEmployerOrgId();
  if (!id) throw new EmployerApiError(400, "No organization selected");
  const API_BASE =
    (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL) ||
    "http://localhost:8000";
  const res = await fetch(`${API_BASE}/api/v1/marketplace/orgs/${id}/activation`, {
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    throw new EmployerApiError(res.status, await res.text());
  }
  return res.json();
}

export async function listAudit(
  limit = 50,
  orgId?: string,
): Promise<{ data: AuditEntry[] }> {
  return employerFetch(orgPath(`/audit?limit=${limit}`, orgId));
}

export async function listMembers(orgId?: string) {
  return employerFetch<{
    data: (EmployerUser & { role: string; membership_id: string })[];
  }>(orgPath("/members", orgId));
}

export async function createInvite(email: string, role: string, orgId?: string) {
  return employerFetch<{
    data: {
      id: string;
      email: string;
      role: string;
      token: string;
      expires_at: string | null;
    };
    note?: string;
  }>(orgPath("/invites", orgId), {
    method: "POST",
    body: JSON.stringify({ email, role }),
  });
}

export async function listMessages(orgId?: string) {
  return employerFetch<{ data: EmployerMessage[] }>(orgPath("/messages", orgId));
}

export type DashboardSnapshot = {
  jobs: EmployerJob[];
  analytics: AnalyticsData | null;
  recentAudit: AuditEntry[];
  summary?: {
    jobs: {
      total: number;
      by_status: Record<string, number>;
      active: number;
      draft: number;
      pending_verification: number;
    };
    applicants: {
      total: number;
      by_stage: Record<string, number>;
      shortlisted: number;
    };
  };
};

export async function fetchDashboard(orgId?: string): Promise<DashboardSnapshot> {
  // Prefer aggregate dashboard when available
  try {
    type DashPayload = {
      data: {
        jobs: NonNullable<DashboardSnapshot["summary"]>["jobs"];
        applicants: NonNullable<DashboardSnapshot["summary"]>["applicants"];
        recent_activity: {
          id: string;
          action: string;
          entity_type: string;
          entity_id: string | null;
          created_at: string | null;
        }[];
      };
    };
    const dash = await employerFetch<DashPayload>(orgPath("/dashboard", orgId));
    const jobsRes = await listJobs(orgId);
    return {
      jobs: jobsRes.data,
      analytics: {
        event_counts: {},
        pipeline_stages: dash.data.applicants.by_stage,
        rates: {},
        privacy: "Aggregates only",
      },
      recentAudit: dash.data.recent_activity.map((r) => ({
        id: r.id,
        action: r.action,
        actor_user_id: null,
        entity_type: r.entity_type,
        entity_id: r.entity_id,
        details: null,
        created_at: r.created_at,
      })),
      summary: {
        jobs: dash.data.jobs,
        applicants: dash.data.applicants,
      },
    };
  } catch (e) {
    if (!(e instanceof EmployerApiError) || (e.status !== 404 && e.status !== 405)) {
      throw e;
    }
  }

  const jobsRes = await listJobs(orgId);
  let analytics: AnalyticsData | null = null;
  try {
    const a = await getAnalytics(undefined, orgId);
    analytics = a.data;
  } catch (e) {
    if (e instanceof EmployerApiError && e.status === 404) {
      analytics = null;
    } else {
      throw e;
    }
  }
  const audit = await listAudit(30, orgId);
  return {
    jobs: jobsRes.data,
    analytics,
    recentAudit: audit.data,
  };
}

export async function getAtsDetail(atsId: string, orgId?: string) {
  return employerFetch<{
    data: AtsApplication;
    history: {
      from_stage: string | null;
      to_stage: string;
      note: string | null;
      actor_user_id: string | null;
      created_at: string | null;
    }[];
  }>(orgPath(`/ats/${atsId}`, orgId));
}

export async function previewAtsResume(atsId: string, orgId?: string) {
  return employerFetch<{ data: Record<string, unknown>; note?: string }>(
    orgPath(`/ats/${atsId}/resume`, orgId),
  );
}

export async function revokeInvite(inviteId: string, orgId?: string) {
  return employerFetch<{ ok: boolean }>(orgPath(`/invites/${inviteId}/revoke`, orgId), {
    method: "POST",
    body: "{}",
  });
}

export type InterviewParticipant = { email: string; name?: string };

export type InterviewApplicationSummary = {
  ats_id: string;
  stage: string;
  job_id: string;
  job_title: string | null;
  candidate_id: string;
  candidate_label: string | null;
};

export type Interview = {
  id: string;
  ats_application_id: string;
  scheduled_at: string | null;
  ends_at: string | null;
  timezone: string;
  interview_type: string;
  status: string;
  notes: string | null;
  participants: InterviewParticipant[];
  cancelled_at: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  invitation_delivery?: string;
  note?: string;
  application?: InterviewApplicationSummary;
};

export type ParticipantConflictWarning = {
  interview_id: string;
  ats_application_id: string;
  emails: string[];
  scheduled_at: string | null;
};

export type OrgDeletionRequest = {
  id: string;
  organization_id: string;
  requested_by_user_id: string;
  status: string;
  assigned_to: string | null;
  reviewer_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  organization_deleted: boolean;
  note?: string;
};

export async function listOrgInterviews(
  orgId?: string,
  when: "all" | "upcoming" | "past" = "all",
): Promise<{ data: Interview[]; meta: { count: number; when?: string } }> {
  const q = when === "all" ? "" : `?when=${when}`;
  return employerFetch(orgPath(`/interviews${q}`, orgId));
}

export async function listAtsInterviews(
  atsId: string,
  orgId?: string,
): Promise<{ data: Interview[]; meta: { count: number } }> {
  return employerFetch(orgPath(`/ats/${atsId}/interviews`, orgId));
}

export type ScheduleInterviewBody = {
  scheduled_at: string;
  ends_at?: string;
  timezone: string;
  interview_type: string;
  notes?: string | null;
  participants?: InterviewParticipant[];
};

export type PatchInterviewBody = Partial<ScheduleInterviewBody> & {
  status?: string;
};

export async function scheduleInterview(
  atsId: string,
  body: ScheduleInterviewBody,
  orgId?: string,
): Promise<{
  data: Interview;
  warnings?: { participant_conflicts: ParticipantConflictWarning[] };
  note?: string;
}> {
  return employerFetch(orgPath(`/ats/${atsId}/interviews`, orgId), {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function updateInterview(
  atsId: string,
  interviewId: string,
  body: PatchInterviewBody,
  orgId?: string,
): Promise<{
  data: Interview;
  warnings?: { participant_conflicts: ParticipantConflictWarning[] };
  note?: string;
}> {
  return employerFetch(orgPath(`/ats/${atsId}/interviews/${interviewId}`, orgId), {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function cancelInterview(
  atsId: string,
  interviewId: string,
  orgId?: string,
): Promise<{ data: Interview; note?: string }> {
  return employerFetch(orgPath(`/ats/${atsId}/interviews/${interviewId}/cancel`, orgId), {
    method: "POST",
    body: "{}",
  });
}

export async function exportOrganization(
  orgId?: string,
): Promise<{ data: Record<string, unknown>; note?: string }> {
  return employerFetch(orgPath("/export", orgId));
}

export async function listDeletionRequests(
  orgId?: string,
): Promise<{ data: OrgDeletionRequest[]; meta: { count: number }; note?: string }> {
  return employerFetch(orgPath("/deletion-requests", orgId));
}

export async function requestOrgDeletion(
  orgId?: string,
): Promise<{ data: OrgDeletionRequest; note?: string }> {
  return employerFetch(orgPath("/deletion-requests", orgId), {
    method: "POST",
    body: "{}",
  });
}