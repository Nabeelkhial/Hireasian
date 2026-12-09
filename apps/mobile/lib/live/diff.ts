// Pure: turns two polls into the doc's live events. No Expo imports, so vitest can run it.

export type LiveType =
  | "application.status_changed"
  | "match.new"
  | "saved.changed"
  | "notification.new"
  | "ai.draft_progress"
  | "recruiter.candidate_ranked"
  | "entitlement.changed";

export type LiveEvent = { type: LiveType; id: string; payload: Record<string, unknown>; at: string };

export type Snapshot = {
  apps: Record<string, string>; // application id -> status
  unread: number;
  saved: number;
};

/** First poll (prev null) is the baseline: it emits nothing, so opening the app never "replays" history. */
export function diffSnapshots(prev: Snapshot | null, next: Snapshot, at = new Date().toISOString()): LiveEvent[] {
  if (!prev) return [];
  const out: LiveEvent[] = [];
  for (const [id, status] of Object.entries(next.apps)) {
    const from = prev.apps[id];
    if (from !== undefined && from !== status) {
      out.push({ type: "application.status_changed", id, payload: { from, status }, at });
    }
  }
  if (next.unread > prev.unread) {
    out.push({ type: "notification.new", id: `unread-${next.unread}`, payload: { unread: next.unread }, at });
  }
  if (next.saved !== prev.saved) {
    out.push({ type: "saved.changed", id: `saved-${next.saved}`, payload: { count: next.saved }, at });
  }
  return out;
}
