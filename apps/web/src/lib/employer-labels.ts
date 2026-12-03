export const ATS_STAGES = [
  "applied",
  "under_review",
  "shortlisted",
  "interview",
  "assessment",
  "offer",
  "hired",
  "rejected",
  "withdrawn",
] as const;

export function stageLabel(stage: string): string {
  if (stage === "under_review") return "Reviewing";
  return stage
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function postingStatusLabel(status: string): string {
  const map: Record<string, string> = {
    draft: "Draft",
    pending_review: "Pending review",
    published: "Published",
    paused: "Paused",
    closed: "Closed",
    archived: "Archived",
  };
  return map[status] ?? status;
}

export function verificationLabel(status: string): string {
  const map: Record<string, string> = {
    unverified: "Unverified",
    pending: "Verification pending",
    verified: "Verified",
    rejected: "Verification declined",
  };
  return map[status] ?? status;
}

export function verificationBadgeVariant(
  status: string,
): "neutral" | "amber" | "green" | "red" {
  if (status === "verified") return "green";
  if (status === "pending") return "amber";
  if (status === "rejected") return "red";
  return "neutral";
}