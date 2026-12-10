import { prioritisedRecommendations, type RiAnalysis } from "@/lib/resume/intelligence";

export type NextActionHref =
  | "/welcome"
  | "/resume"
  | "/resume/intelligence"
  | "/(tabs)/discover"
  | `/job/${string}`;

export type NextAction = {
  kind: "profile" | "resume" | "ri" | "job" | "discover";
  title: string;
  body: string;
  cta: string;
  href: NextActionHref;
  /** Resume Quality score to show in a ring (document clarity, not hire chance). */
  score: number | null;
};

export type TopRec = {
  id: string;
  title: string;
  company_name?: string;
  reason?: string;
};

/** RI scores below this surface the top real recommendation before job matches. */
export const RI_ACTION_THRESHOLD = 70;

/**
 * One next step, built only from what the API returned: auth state, resume
 * state, Resume Intelligence recommendations and the top job recommendation.
 */
export function deriveNextAction(input: {
  signedIn: boolean;
  resumeReady: boolean;
  /** "draft": uploaded but not reviewed yet. */
  resumeStatus?: string | null;
  ri: RiAnalysis | null;
  topRec: TopRec | null;
}): NextAction {
  const { signedIn, resumeReady, resumeStatus, ri, topRec } = input;
  if (!signedIn) {
    return {
      kind: "profile",
      title: "Start your profile",
      body: "A few preferences unlock Discover. Ranking never uses name, photo, or nationality.",
      cta: "Continue",
      href: "/welcome",
      score: null,
    };
  }
  if (!resumeReady && resumeStatus === "draft") {
    return {
      kind: "resume",
      title: "Review your resume",
      body: "Confirm what we read from it. Only confirmed facts are used for matching and applications.",
      cta: "Review",
      href: "/resume",
      score: null,
    };
  }
  if (!resumeReady) {
    return {
      kind: "resume",
      title: "Add a resume",
      body: "Upload your resume to see how well each job fits you.",
      cta: "Open resume",
      href: "/resume",
      score: null,
    };
  }

  const score = ri?.resume_quality?.score ?? null;
  const rec = prioritisedRecommendations(ri)[0];
  const riAction: NextAction | null = rec?.action
    ? {
        kind: "ri",
        title: rec.problem?.trim() || "Strengthen your resume",
        body: rec.action,
        cta: "Open Resume Intelligence",
        href: "/resume/intelligence",
        score: typeof score === "number" ? score : null,
      }
    : null;
  const jobAction: NextAction | null = topRec
    ? {
        kind: "job",
        title: `Review ${topRec.title}`,
        body:
          topRec.reason?.trim() ||
          `${topRec.company_name ? `${topRec.company_name} · ` : ""}One of your best fits today. Fit is not a chance of being hired.`,
        cta: "Open job",
        href: `/job/${topRec.id}`,
        score: typeof score === "number" ? score : null,
      }
    : null;

  if (riAction && typeof score === "number" && score < RI_ACTION_THRESHOLD) return riAction;
  if (jobAction) return jobAction;
  if (riAction) return riAction;
  return {
    kind: "discover",
    title: "Review today’s matches",
    body: "Swipe with intent — Pass and Interested never submit an application.",
    cta: "Open Discover",
    href: "/(tabs)/discover",
    score: typeof score === "number" ? score : null,
  };
}
