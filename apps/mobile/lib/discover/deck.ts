export type Decision = "pass" | "interested" | "priority";

export type DeckJob = { id: string; title: string };

export type DeckHistoryItem = { jobId: string; decision: Decision };

export type DeckState = {
  jobs: DeckJob[];
  index: number;
  history: DeckHistoryItem[];
  toast: string;
};

const TOAST: Record<Decision, string> = {
  pass: "Passed",
  interested: "Saved as interested",
  priority: "Priority saved",
};

export function createDeckState(jobs: DeckJob[]): DeckState {
  return { jobs, index: 0, history: [], toast: "" };
}

/** Handoff: |dx|>110 pass/interested; dy<-130 priority; horizontal wins if both. */
export function decideFromPan(dx: number, dy: number): Decision | null {
  if (Math.abs(dx) > 110) return dx > 0 ? "interested" : "pass";
  if (dy < -130) return "priority";
  return null;
}

export function rotationDegrees(dx: number): number {
  return dx / 18;
}

export function stampOpacity(dx: number, side: "interested" | "pass"): number {
  const raw = side === "interested" ? dx : -dx;
  return Math.max(0, Math.min(1, raw / 100));
}

export function applyDecision(state: DeckState, decision: Decision): DeckState {
  if (state.index >= state.jobs.length) return state;
  const job = state.jobs[state.index];
  return {
    ...state,
    index: state.index + 1,
    history: [...state.history, { jobId: job.id, decision }],
    toast: TOAST[decision],
  };
}

export function undoDecision(state: DeckState): DeckState {
  if (state.history.length === 0 || state.index === 0) {
    return { ...state, toast: "" };
  }
  return {
    ...state,
    index: state.index - 1,
    history: state.history.slice(0, -1),
    toast: "",
  };
}

export function isEmpty(state: DeckState): boolean {
  return state.index >= state.jobs.length;
}

export type AutoResult = { enqueued?: boolean; handoff?: boolean; reason?: string; policy?: { reasons?: string[] } } | null;

/** What a right swipe actually did, once the server answers. Undefined keeps the deck's default. */
/** Shown with a "See similar" action (SwipeDeck) that opens roles open to the candidate. */
export const NOT_OPEN_TOAST = "Saved. This role isn't open to your country";

export function autoApplyToast(r: AutoResult | undefined): string | undefined {
  if (!r) return undefined;
  if (r.enqueued) return "Applying for you. Track it in Applied";
  if (r.handoff) return "Ready for you to finish. See Applied";
  if (r.reason === "duplicate_or_in_flight") return "Already applying to this one";
  if (r.policy?.reasons?.includes("country_not_eligible")) return NOT_OPEN_TOAST;
  if (r.reason === "ineligible") return "Saved. Not a fit for auto-apply";
  return undefined;
}
