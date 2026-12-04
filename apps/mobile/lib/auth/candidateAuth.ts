import { apiPost, ApiError } from "@/lib/api";
import { userFacingApiError } from "@/lib/apiErrors";
import { assertPasswordAllowedForRelease } from "@/lib/auth/devPasswordGuard";
import { attemptCandidateLoginOrDetectEmployer } from "@/lib/auth/employer-gate";
import { isEmployerAccessToken } from "@/lib/auth/jwt-payload";
import { mapSessionCandidate, type SessionCandidate } from "@/stores/session";

export type AuthResponse = {
  access_token: string;
  refresh_token?: string;
  candidate: SessionCandidate & Record<string, unknown>;
};

export type CandidateAuthResult =
  | { kind: "candidate"; auth: AuthResponse }
  | { kind: "employer" }
  | { kind: "error"; message: string; status?: number };

export type RegisterInput = {
  email: string;
  password: string;
  first?: string;
  last?: string;
};

export type LoginInput = {
  email: string;
  password: string;
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function registerCandidate(input: RegisterInput): Promise<CandidateAuthResult> {
  const email = normalizeEmail(input.email);
  assertPasswordAllowedForRelease(input.password);
  try {
    const auth = await apiPost<AuthResponse>("/api/v1/auth/register", {
      email,
      password: input.password,
      first: (input.first ?? "").trim(),
      last: (input.last ?? "").trim(),
    });
    if (isEmployerAccessToken(auth.access_token)) return { kind: "employer" };
    return { kind: "candidate", auth };
  } catch (e) {
    const message = userFacingApiError(e, "Could not create account");
    const status = e instanceof ApiError ? e.status : undefined;
    return { kind: "error", message, status };
  }
}

export async function loginCandidate(input: LoginInput): Promise<CandidateAuthResult> {
  const email = normalizeEmail(input.email);
  assertPasswordAllowedForRelease(input.password);
  const probe = await attemptCandidateLoginOrDetectEmployer(email, input.password);
  if (probe.kind === "employer") return { kind: "employer" };
  if (probe.kind === "candidate") {
    const auth: AuthResponse = {
      access_token: probe.accessToken,
      refresh_token:
        typeof probe.body.refresh_token === "string" ? probe.body.refresh_token : undefined,
      candidate: probe.body.candidate as AuthResponse["candidate"],
    };
    return { kind: "candidate", auth };
  }
  if (probe.kind === "rate_limited") {
    return {
      kind: "error",
      message: userFacingApiError(
        new ApiError(429, "rate limited"),
        "Too many attempts — wait a moment and try again",
      ),
      status: 429,
    };
  }
  return { kind: "error", message: "Invalid email or password", status: 401 };
}

export function candidateFromAuth(auth: AuthResponse, fallback?: Partial<SessionCandidate>): SessionCandidate {
  const base = mapSessionCandidate(auth.candidate as Record<string, unknown>);
  return {
    ...base,
    first: base.first || fallback?.first || "",
    last: base.last || fallback?.last || "",
  };
}

export type PasswordResetRequestOut = {
  ok: boolean;
  message: string;
  email_delivery: {
    status: string;
    detail?: string | null;
    provider?: string;
    provider_message_id?: string | null;
  };
};

export async function requestPasswordReset(email: string): Promise<PasswordResetRequestOut> {
  return apiPost<PasswordResetRequestOut>("/api/v1/auth/password-reset/request", {
    email: normalizeEmail(email),
  });
}

export async function confirmPasswordReset(
  token: string,
  newPassword: string,
): Promise<{ ok: boolean; message: string }> {
  assertPasswordAllowedForRelease(newPassword);
  return apiPost<{ ok: boolean; message: string }>("/api/v1/auth/password-reset/confirm", {
    token: token.trim(),
    new_password: newPassword,
  });
}

export function describeEmailDelivery(delivery: PasswordResetRequestOut["email_delivery"]): string {
  if (delivery.status === "blocked") {
    return "Email delivery is not configured on the server (RESEND_API_KEY). If an account exists, a reset token was still issued — ask your admin or check server logs in dev.";
  }
  if (delivery.status === "skipped") {
    return "If an account exists for that email, we attempted delivery. Check your inbox and spam.";
  }
  if (delivery.status === "sent" || delivery.status === "ok") {
    return "Check your email for a one-time reset token.";
  }
  return delivery.detail ?? "Check your email if an account exists.";
}