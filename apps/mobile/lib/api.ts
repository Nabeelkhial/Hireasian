import { refreshAccessToken } from "@/lib/auth-refresh";
import { getAccessToken, useSessionStore } from "@/stores/session";

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000";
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
  retried: boolean,
): Promise<Response> {
  const res = await fetch(`${API_URL}${path}`, init);
  if (
    res.status === 401 &&
    !retried &&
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
    return apiFetchRaw(path, { ...init, headers: nextHeaders }, true);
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

  constructor(status: number, message: string, opts?: { code?: string; body?: unknown }) {
    super(message);
    this.status = status;
    this.code = opts?.code;
    this.body = opts?.body;
  }
}

async function parseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    let code: string | undefined;
    let body: unknown;
    try {
      body = await res.json();
      const detail = (body as { detail?: unknown }).detail;
      if (typeof detail === "string") {
        message = detail;
      } else if (detail && typeof detail === "object") {
        const d = detail as ApiErrorBody;
        code = d.code;
        message = d.message || message;
      }
    } catch {
      // ignore
    }
    throw new ApiError(res.status, message, { code, body });
  }
  return (await res.json()) as T;
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await apiFetchRaw(path, {
    method: "GET",
    headers: authHeaders(),
  }, false);
  return parseJson<T>(res);
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await apiFetchRaw(path, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(body),
  }, false);
  return parseJson<T>(res);
}

export async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  const res = await apiFetchRaw(path, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify(body),
  }, false);
  return parseJson<T>(res);
}

export async function apiPut<T>(path: string, body: unknown): Promise<T> {
  const res = await apiFetchRaw(path, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify(body),
  }, false);
  return parseJson<T>(res);
}

export async function apiDelete<T>(path: string): Promise<T> {
  const res = await apiFetchRaw(path, {
    method: "DELETE",
    headers: authHeaders(),
  }, false);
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
  }, false);
  return parseJson<T>(res);
}