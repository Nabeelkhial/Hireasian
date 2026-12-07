/**
 * Canonical inventory of mobile product routes.
 * Employer product routes must never appear here.
 */
export const CANDIDATE_MOBILE_ROUTES = [
  "index",
  "welcome",
  "sign-in",
  "forgot-password",
  "reset-password",
  "onboarding/[step]",
  "(tabs)",
  "(tabs)/index",
  "(tabs)/discover",
  "(tabs)/applications",
  "(tabs)/saved",
  "(tabs)/career",
  "(tabs)/profile",
  "job/[id]",
  "job/resume-analysis/[id]",
  "job/resume-tailor/[id]",
  "job/closed",
  "job/report",
  "apply/[id]",
  "apply/preview/[id]",
  "apply/assisted/[id]",
  "apply/ai-failed",
  "application/[id]",
  "resume/index",
  "resume/review",
  "resume/templates",
  "resume/builder",
  "resume/preview",
  "resume/intelligence",
  "career-potential/index",
  "career-potential/pathway/[id]",
  "career-potential/plan/[id]",
  "career-potential/history",
  "career/mock-interview",
  "autonomous-apply/index",
  "autonomous-apply/consent",
  "autonomous-apply/queue",
  "autonomous-apply/campaigns",
  "paywall",
  "purchased",
  "payment-failed",
  "settings",
  "session-expired",
  "notifications",
  "notifications-permission",
  "employer-web",
  "+not-found",
] as const;

/** Paths that must never be registered as employer product screens on mobile. */
export const FORBIDDEN_EMPLOYER_MOBILE_ROUTE_PREFIXES = [
  "employer/dashboard",
  "employer/jobs",
  "employer/pipeline",
  "employer/talent",
  "employer/interviews",
  "employer/billing",
  "employer/settings",
  "employer/onboarding",
  "employer/login",
  "employer/register",
  "employer/team",
  "employer/analytics",
] as const;

export function mobileRouteInventoryIsCandidateOnly(
  routes: readonly string[] = CANDIDATE_MOBILE_ROUTES,
): boolean {
  return !routes.some((route) =>
    FORBIDDEN_EMPLOYER_MOBILE_ROUTE_PREFIXES.some(
      (prefix) => route === prefix || route.startsWith(`${prefix}/`),
    ),
  );
}
