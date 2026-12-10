import { refreshAccessToken } from "@/lib/auth-refresh";
import { resolveApiUrl } from "@/lib/apiUrl";
import { getAccessToken, useSessionStore } from "@/stores/session";

// Fail-closed in release: resolveApiUrl throws if EXPO_PUBLIC_API_URL is missing/local.
export const API_URL = resolveApiUrl();
export const DEVICE_ID = "mobile-dev-1";

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Device-Id": DEVICE_ID,
    ...extra,
  };
  const token = getAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function shouldAttemptRefreshOn401(path: string): boolean {
  if (path.includes("/auth/refresh")) return false;
  if (path.includes("/auth/login")) return false;
  if (path.includes("/auth/register")) return false;
  return true;
}

type ApiFetchInit = {
  method: string;
  headers: Record<string, string>;
  body?: BodyInit;
};

async function apiFetchRaw(
  path: string,
  init: ApiFetchInit,
  opts: { networkRetried?: boolean; authRetried?: boolean } = {},
): Promise<Response> {
  const networkRetried = opts.networkRetried ?? false;
  const authRetried = opts.authRetried ?? false;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch (err) {
    // One automatic retry on transient network failures (cold tab, wake from sleep).
    if (!networkRetried) {
      return apiFetchRaw(path, init, { networkRetried: true, authRetried });
    }
    throw err;
  }
  if (
    res.status === 401 &&
    !authRetried &&
    shouldAttemptRefreshOn401(path)
  ) {
    const refreshed = await refreshAccessToken();
    if (!refreshed) {
      await useSessionStore.getState().clearSession();
      return res;
    }
    const nextHeaders = { ...init.headers };
    const token = getAccessToken();
    if (token) {
      nextHeaders.Authorization = `Bearer ${token}`;
    } else {
      delete nextHeaders.Authorization;
    }
    return apiFetchRaw(path, { ...init, headers: nextHeaders }, {
      networkRetried,
      authRetried: true,
    });
  }
  return res;
}

export type ApiErrorBody = {
  code?: string;
  message?: string;
  similar?: unknown;
};

export class ApiError extends Error {
  status: number;
  code?: string;
  body?: unknown;
  /** Server's X-Request-Id: matches the API log line for this failure. */
  requestId?: string;

  constructor(status: number, message: string, opts?: { code?: string; body?: unknown; requestId?: string }) {
    super(message);
    this.status = status;
    this.code = opts?.code;
    this.body = opts?.body;
    this.requestId = opts?.requestId;
  }
}

async function parseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message =
      res.status === 429
        ? "Too many attempts. Wait a moment and try again"
        : `HTTP ${res.status}`;
    let code: string | undefined;
    let body: unknown;
    try {
      body = await res.json();
      const detail = (body as { detail?: unknown }).detail;
      if (res.status === 429) {
        message = "Too many attempts. Wait a moment and try again";
      } else if (typeof detail === "string") {
        message = detail;
      } else if (detail && typeof detail === "object") {
        const d = detail as ApiErrorBody;
        code = d.code;
        message = d.message || message;
      }
    } catch {
      // ignore
    }
    throw new ApiError(res.status, message, { code, body, requestId: res.headers.get("x-request-id") ?? undefined });
  }
  return (await res.json()) as T;
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await apiFetchRaw(path, {
    method: "GET",
    headers: authHeaders(),
  });
  return parseJson<T>(res);
}

/** GET a text/HTML body (e.g. resume preview). No JSON Content-Type on a GET. */
export async function apiGetText(path: string): Promise<string> {
  const headers = authHeaders({ Accept: "text/html" });
  delete headers["Content-Type"];
  const res = await apiFetchRaw(path, { method: "GET", headers });
  if (!res.ok) {
    // Reuses the JSON error parsing so failures surface as ApiError.
    return parseJson<string>(res);
  }
  return res.text();
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await apiFetchRaw(path, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return parseJson<T>(res);
}

export async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  const res = await apiFetchRaw(path, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return parseJson<T>(res);
}

export async function apiPut<T>(path: string, body: unknown): Promise<T> {
  const res = await apiFetchRaw(path, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return parseJson<T>(res);
}

export async function apiDelete<T>(path: string): Promise<T> {
  const res = await apiFetchRaw(path, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return parseJson<T>(res);
}

export async function apiUpload<T>(path: string, file: { uri: string; name: string; type: string }): Promise<T> {
  const form = new FormData();
  form.append("file", {
    uri: file.uri,
    name: file.name,
    type: file.type,
  } as unknown as Blob);

  const headers: Record<string, string> = { "X-Device-Id": DEVICE_ID };
  const token = getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await apiFetchRaw(path, {
    method: "POST",
    headers,
    body: form,
  });
  return parseJson<T>(res);
}