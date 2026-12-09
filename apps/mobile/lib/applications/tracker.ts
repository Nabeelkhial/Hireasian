import { colors } from "@hireasian/tokens";

export type TrackerStatus =
  | "preparing"
  | "awaiting_approval"
  | "approved"
  | "ready"
  | "submitted_unconfirmed"
  | "applied"
  | "not_applied"
  | "withdrawn"
  | "expired"
  | "queued"
  | "submitting"
  | "needs_candidate_review"
  | "requires_human"
  | "blocked_by_provider"
  | "duplicate_prevented"
  | "failed_retryable"
  | "failed_permanent"
  | "cancelled"
  | "revoked"
  | "submission_unknown";

export const TRACKER_GROUP_ORDER: TrackerStatus[] = [
  "needs_candidate_review",
  "requires_human",
  "queued",
  "preparing",
  "submitting",
  "awaiting_approval",
  "approved",
  "ready",
  "submitted_unconfirmed",
  "submission_unknown",
  "failed_retryable",
  "blocked_by_provider",
  "applied",
  "not_applied",
  "duplicate_prevented",
  "failed_permanent",
  "cancelled",
  "revoked",
];

export const TRACKER_STATUS_LABEL: Record<TrackerStatus, string> = {
  preparing: "Preparing",
  awaiting_approval: "Ready to submit",
  approved: "Approved — submit",
  ready: "Ready",
  submitted_unconfirmed: "Submitted, confirm",
  applied: "Applied",
  not_applied: "Didn’t apply",
  withdrawn: "Withdrawn",
  expired: "Expired",
  queued: "Queued",
  submitting: "Submitting",
  needs_candidate_review: "Needs your review",
  requires_human: "Finish on site",
  blocked_by_provider: "Blocked by employer site",
  duplicate_prevented: "Already applied",
  failed_retryable: "Failed, retry",
  failed_permanent: "Failed",
  cancelled: "Cancelled",
  revoked: "Authorization revoked",
  submission_unknown: "Outcome uncertain",
};

export const TRACKER_STATUS_DOT: Record<TrackerStatus, string> = {
  preparing: colors["on-tint-amber"],
  awaiting_approval: colors.jade,
  approved: colors.jade,
  ready: colors.jade,
  submitted_unconfirmed: colors.danger,
  applied: colors.ink,
  not_applied: colors.muted,
  withdrawn: colors.muted,
  expired: colors.muted,
  queued: colors["on-tint-amber"],
  submitting: colors["on-tint-amber"],
  needs_candidate_review: colors.danger,
  requires_human: colors.danger,
  blocked_by_provider: colors.danger,
  duplicate_prevented: colors.muted,
  failed_retryable: colors.danger,
  failed_permanent: colors.danger,
  cancelled: colors.muted,
  revoked: colors.muted,
  submission_unknown: colors.danger,
};

const DOT_ROLE: Record<TrackerStatus, "amber" | "jade" | "danger" | "ink" | "muted"> = {
  preparing: "amber",
  awaiting_approval: "jade",
  approved: "jade",
  ready: "jade",
  submitted_unconfirmed: "danger",
  applied: "ink",
  not_applied: "muted",
  withdrawn: "muted",
  expired: "muted",
  queued: "amber",
  submitting: "amber",
  needs_candidate_review: "danger",
  requires_human: "danger",
  blocked_by_provider: "danger",
  duplicate_prevented: "muted",
  failed_retryable: "danger",
  failed_permanent: "danger",
  cancelled: "muted",
  revoked: "muted",
  submission_unknown: "danger",
};

/** Theme-aware status dot color (light + dark). Prefer over TRACKER_STATUS_DOT in UI. */
export function trackerStatusDot(
  status: TrackerStatus,
  theme: {
    ink: string;
    muted: string;
    jade: string;
    danger: string;
    "on-tint-amber": string;
  },
): string {
  const role = DOT_ROLE[status];
  if (role === "amber") return theme["on-tint-amber"];
  return theme[role];
}

export const TRACKER_STATUS_NOTE: Record<TrackerStatus, string> = {
  preparing: "Finish your draft",
  awaiting_approval: "Preview then submit",
  approved: "Submit on employer site",
  ready: "Waiting on you",
  submitted_unconfirmed: "Confirm you applied",
  applied: "Confirmed",
  not_applied: "Marked as not submitted",
  withdrawn: "Withdrawn",
  expired: "Draft expired",
  queued: "Waiting in autonomous queue",
  submitting: "Sending through authorized channel",
  needs_candidate_review: "Answer or confirm before submit",
  requires_human: "Open it to finish. Your answers are ready to copy",
  blocked_by_provider: "The site blocked automation. We don’t bypass it",
  duplicate_prevented: "Duplicate blocked",
  failed_retryable: "Temporary failure",
  failed_permanent: "Could not submit",
  cancelled: "Cancelled",
  revoked: "Consent revoked",
  submission_unknown: "Not resent. Waiting for confirmation",
};

export const TRACKER_ACTIVE: TrackerStatus[] = [
  "preparing",
  "awaiting_approval",
  "approved",
  "ready",
  "submitted_unconfirmed",
  "applied",
];
