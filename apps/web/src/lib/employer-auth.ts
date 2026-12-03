export const EMPLOYER_TOKEN_KEY = "ha_employer_token";
export const EMPLOYER_ORG_KEY = "ha_employer_org_id";

export type EmployerUser = {
  id: string;
  email: string;
  first: string;
  last: string;
};

export type EmployerOrganization = {
  id: string;
  name: string;
  website: string | null;
  domain: string | null;
  industry: string | null;
  company_size: string | null;
  headquarters: string | null;
  logo_url: string | null;
  description: string | null;
  verification_status: string;
  role?: string | null;
};

export type AuthPayload = {
  access_token: string;
  token_type: string;
  employer_user: EmployerUser;
  organizations: EmployerOrganization[];
};

export function getEmployerToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(EMPLOYER_TOKEN_KEY);
}

export function setEmployerToken(token: string): void {
  localStorage.setItem(EMPLOYER_TOKEN_KEY, token);
}

export function clearEmployerAuth(): void {
  localStorage.removeItem(EMPLOYER_TOKEN_KEY);
  localStorage.removeItem(EMPLOYER_ORG_KEY);
}

export function getEmployerOrgId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(EMPLOYER_ORG_KEY);
}

export function setEmployerOrgId(orgId: string): void {
  localStorage.setItem(EMPLOYER_ORG_KEY, orgId);
}

export function persistAuth(payload: AuthPayload): void {
  setEmployerToken(payload.access_token);
  const first = payload.organizations[0];
  if (first?.id) {
    setEmployerOrgId(first.id);
  }
}

export function logoutEmployer(): void {
  clearEmployerAuth();
  if (typeof window !== "undefined") {
    window.location.href = "/employer/login";
  }
}