const API_BASE =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL) ||
  "http://localhost:8000";

export const OPS_TOKEN_STORAGE_KEY = "hireasian.ops.token";

export class OpsApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

export function getOpsToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(OPS_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setOpsToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(OPS_TOKEN_STORAGE_KEY, token.trim());
  } catch {
    // ignore quota / private mode
  }
}

export function clearOpsToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(OPS_TOKEN_STORAGE_KEY);
  } catch {
    // ignore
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

async function opsFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getOpsToken();
  if (!token) {
    throw new OpsApiError(401, "Ops token required — enter it on the Ops home page");
  }
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("X-Ops-Token", token);
  if (init.body && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}/api/v1${path}`, { ...init, headers });

  if (!res.ok) {
    throw new OpsApiError(res.status, await parseError(res));
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export type OpsDeletionRequest = {
  id: string;
  organization_id: string;
  organization_name: string | null;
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

export type OpsAuditHistoryItem = {
  id: string;
  action: string;
  actor_user_id: string | null;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string | null;
};

export async function listDeletionRequests(filters?: {
  status?: string;
  organization_id?: string;
  created_from?: string;
  created_to?: string;
}): Promise<{ data: OpsDeletionRequest[]; meta: { count: number; as_of?: string } }> {
  const qs = new URLSearchParams();
  if (filters?.status) qs.set("status", filters.status);
  if (filters?.organization_id) qs.set("organization_id", filters.organization_id);
  if (filters?.created_from) qs.set("created_from", filters.created_from);
  if (filters?.created_to) qs.set("created_to", filters.created_to);
  const q = qs.toString() ? `?${qs}` : "";
  return opsFetch(`/ops/organizations/deletion-requests${q}`);
}

export async function getDeletionRequest(id: string): Promise<{
  data: OpsDeletionRequest;
  history: OpsAuditHistoryItem[];
  note?: string;
}> {
  return opsFetch(`/ops/organizations/deletion-requests/${id}`);
}

export async function assignDeletionRequest(
  id: string,
  assigned_to: string,
): Promise<{ data: OpsDeletionRequest }> {
  return opsFetch(`/ops/organizations/deletion-requests/${id}/assign`, {
    method: "POST",
    body: JSON.stringify({ assigned_to }),
  });
}

export async function decideDeletionRequest(
  id: string,
  body: { decision: "approve" | "reject"; reason: string; reviewed_by?: string },
): Promise<{ data: OpsDeletionRequest; note?: string }> {
  return opsFetch(`/ops/organizations/deletion-requests/${id}/decide`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}