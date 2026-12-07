import { passwordContinueLabel } from "@/lib/auth/passwordPolicy";

export type BasicsInput = {
  first: string;
  last: string;
  email: string;
  password: string;
  country: string;
  consents: boolean;
  authMode: "create" | "signin";
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

/** Returns null when Continue may proceed; otherwise the disabled button label. */
export function basicsContinueLabel(input: BasicsInput): string | null {
  if (!input.first.trim()) return "Add your first name to continue";
  if (!input.last.trim()) return "Add your last name to continue";
  if (!isValidEmail(input.email)) return "Add a valid email to continue";
  const pw = passwordContinueLabel(input.password);
  if (pw) return pw;
  if (!input.country.trim()) return "Choose a country to continue";
  if (!input.consents) return "Accept the required consents to continue";
  return null;
}
