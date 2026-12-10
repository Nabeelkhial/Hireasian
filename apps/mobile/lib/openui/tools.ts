/**
 * Data tools for OpenUI screens (Query / Mutation in OpenUI Lang).
 *
 * Each tool calls the existing API and returns the exact shape a screen binds to, so
 * screen sources stay declarative: `today = Query("today", {}, {...defaults})`.
 * Errors propagate: the Renderer reports `tool-error` and OpenUIScreen shows the error state.
 */
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import { fetchResumeIntelligence } from "@/lib/resume/intelligence";
import { deriveNextAction } from "@/lib/today/nextAction";
import { lastSevenDays } from "@/lib/today/week";

type MeLite = {
  first?: string;
  resume_ready?: boolean;
  applications_count_day?: number;
  applications_daily_cap?: number;
  plan?: string | null;
};
type RecApi = {
  job_id: string;
  title: string;
  company_name: string;
  reason?: string;
  fit_score?: number;
  location?: string | null;
  published_at?: string | null;
  positive_signals?: string[];
};
type AppApi = {
  id: string;
  status: string;
  created_at?: string | null;
  job?: { title?: string; company_name?: string; location?: string | null };
};
type SavedApi = {
  id: string;
  title: string;
  company_name: string;
  location?: string | null;
  fit_score?: number | null;
  closed?: boolean;
};
type NotifApi = { id: string; title: string; body?: string; created_at: string; read_at: string | null };

const IN_PROGRESS = ["preparing", "queued", "submitting", "awaiting_approval", "approved", "ready"];
const NEEDS_YOU = ["needs_candidate_review", "requires_human", "submitted_unconfirmed"];

const STATUS_LABEL: Record<string, [string, "active" | "waiting" | "done" | "closed"]> = {
  applied: ["Applied", "done"],
  submitted_unconfirmed: ["Confirm", "waiting"],
  needs_candidate_review: ["Needs you", "waiting"],
  requires_human: ["Needs you", "waiting"],
  awaiting_approval: ["Approve", "waiting"],
  preparing: ["Preparing", "active"],
  queued: ["Queued", "active"],
  submitting: ["Submitting", "active"],
  withdrawn: ["Withdrawn", "closed"],
  rejected: ["Closed", "closed"],
};

function ago(iso?: string | null): string {
  if (!iso) return "";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? "Today" : days === 1 ? "1d" : `${days}d`;
}

const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");

async function today() {
  const [me, recs, ri, apps, saved, notif] = await Promise.allSettled([
    apiGet<MeLite>("/api/v1/auth/me"),
    apiGet<{ data: RecApi[] }>("/api/v1/recommendations?mode=best&limit=5"),
    fetchResumeIntelligence(),
    apiGet<{ data: AppApi[] }>("/api/v1/applications"),
    apiGet<{ data: unknown[] }>("/api/v1/saved"),
    apiGet<{ data: { unread_count: number } }>("/api/v1/notifications/unread-count"),
  ]);
  if (me.status === "rejected") throw me.reason;
  const m = me.value;
  const appRows = apps.status === "fulfilled" ? apps.value.data ?? [] : [];
  const week = lastSevenDays(appRows.map((a) => a.created_at));
  const top = recs.status === "fulfilled" ? recs.value.data?.[0] : undefined;
  const riValue = ri.status === "fulfilled" ? ri.value : null;
  const next = deriveNextAction({
    signedIn: true,
    resumeReady: Boolean(m.resume_ready),
    ri: riValue,
    topRec: top ? { id: top.job_id, title: top.title, company_name: top.company_name, reason: top.reason } : null,
  });
  const dims = (riValue?.resume_quality?.dimensions ?? []).filter((d) => typeof d.score === "number" && d.max > 0).slice(0, 4);
  return {
    name: m.first || "there",
    unread: notif.status === "fulfilled" ? notif.value.data?.unread_count ?? 0 : 0,
    pill: m.applications_daily_cap ? `${m.applications_count_day ?? 0}/${m.applications_daily_cap} today` : "",
    week,
    saved: saved.status === "fulfilled" ? (saved.value.data ?? []).length : 0,
    in_progress: appRows.filter((a) => IN_PROGRESS.includes(a.status)).length,
    needs_you: appRows.filter((a) => NEEDS_YOU.includes(a.status)).length,
    applied: appRows.filter((a) => a.status === "applied").length,
    has_apps: appRows.length > 0,
    next: { title: next.title, body: next.body, href: String(next.href) },
    resume: {
      has: riValue?.resume_quality?.score != null,
      score: riValue?.resume_quality?.score ?? 0,
      labels: dims.map((d) => d.key.charAt(0).toUpperCase() + d.key.slice(1).replace(/_/g, " ")),
      values: dims.map((d) => Math.round(((d.score ?? 0) / d.max) * 100)),
    },
  };
}

async function matches(args: Record<string, unknown>) {
  const limit = Math.min(Number(args.limit ?? 5) || 5, 20);
  const body = await apiGet<{ data: RecApi[] }>(`/api/v1/recommendations?mode=best&limit=${limit}`);
  return {
    rows: (body.data ?? []).map((r) => ({
      id: r.job_id,
      title: r.title,
      company: r.company_name,
      meta: join(r.company_name, r.location, ago(r.published_at)),
      fit: r.fit_score ?? null,
      reasons: (r.positive_signals ?? []).slice(0, 2),
    })),
  };
}

async function applications() {
  const body = await apiGet<{ data: AppApi[] }>("/api/v1/applications");
  const rows = (body.data ?? []).map((a) => {
    const [label, tone] = STATUS_LABEL[a.status] ?? [a.status.replace(/_/g, " "), "active" as const];
    return {
      id: a.id,
      title: a.job?.title ?? "Application",
      company: a.job?.company_name ?? "",
      subtitle: join(a.job?.company_name, a.job?.location, ago(a.created_at)),
      label,
      tone,
      needs_you: NEEDS_YOU.includes(a.status),
    };
  });
  return {
    rows,
    needs_you: rows.filter((r) => r.needs_you),
    counts: {
      active: rows.filter((r) => r.tone === "active" || r.tone === "waiting").length,
      applied: rows.filter((r) => r.label === "Applied").length,
      needs_you: rows.filter((r) => r.needs_you).length,
      total: rows.length,
    },
  };
}

async function saved() {
  const body = await apiGet<{ data: SavedApi[] }>("/api/v1/saved");
  const rows = (body.data ?? []).map((j) => ({
    id: j.id,
    title: j.title,
    company: j.company_name,
    subtitle: join(j.company_name, j.fit_score != null ? `${Math.round(j.fit_score)} fit` : null, j.location),
    closed: Boolean(j.closed),
  }));
  return { rows, count: rows.length };
}

async function notifications() {
  const body = await apiGet<{ data: NotifApi[] }>("/api/v1/notifications?limit=50");
  const rows = (body.data ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    subtitle: join(n.body, ago(n.created_at)),
    unread: !n.read_at,
  }));
  return { rows, unread: rows.filter((r) => r.unread).length };
}

async function job(args: Record<string, unknown>) {
  const id = String(args.id ?? "");
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new Error("Invalid job id");
  const [detail, match] = await Promise.allSettled([
    apiGet<{ data: Record<string, unknown> }>(`/api/v1/jobs/${id}`),
    apiGet<{ data: Record<string, unknown> }>(`/api/v1/jobs/${id}/match`),
  ]);
  if (detail.status === "rejected") throw detail.reason;
  const d = detail.value.data ?? {};
  const mt = match.status === "fulfilled" ? match.value.data ?? {} : {};
  // Only dimensions the match could score; never invent factors (same rule as the native screen).
  const dims = ((mt.dimensions as { label: string; score: number | null; available: boolean }[] | undefined) ?? [])
    .filter((x) => x.available && x.score != null)
    .slice(0, 6);
  return {
    id,
    title: String(d.title ?? ""),
    company: String(d.company_name ?? ""),
    meta: join(String(d.company_name ?? ""), d.location as string, d.workplace_type as string),
    about: String(d.description_text ?? "").trim().slice(0, 900),
    fit: typeof mt.overall_score === "number" ? Math.round(mt.overall_score) : 0,
    has_fit: typeof mt.overall_score === "number",
    reasons: ((mt.positive_signals as string[] | undefined) ?? []).slice(0, 3),
    labels: dims.map((x) => x.label),
    values: dims.map((x) => Math.round((x.score ?? 0) * 100)),
    matched: (mt.skills_matched as string[] | undefined) ?? [],
    missing: (mt.skills_missing as string[] | undefined) ?? [],
  };
}

async function profile() {
  const [me, act] = await Promise.allSettled([
    apiGet<MeLite & { email?: string; country?: string; discoverable_to_employers?: boolean }>("/api/v1/auth/me"),
    apiGet<{ data: { steps?: { label: string; done: boolean }[] } }>("/api/v1/marketplace/me/activation"),
  ]);
  if (me.status === "rejected") throw me.reason;
  const steps = act.status === "fulfilled" ? act.value.data?.steps ?? [] : [];
  return {
    name: me.value.first ?? "",
    subtitle: join(me.value.email, me.value.country),
    plan: me.value.plan ? me.value.plan.charAt(0).toUpperCase() + me.value.plan.slice(1) : "Free",
    discoverable: Boolean(me.value.discoverable_to_employers),
    steps: { labels: steps.map((s) => s.label), done: steps.map((s) => s.done), complete: steps.every((s) => s.done) },
  };
}

async function setDiscoverable(args: Record<string, unknown>) {
  await apiPatch("/api/v1/employer/candidate/privacy", { discoverable_to_employers: Boolean(args.value) });
  return { ok: true };
}

async function markAllRead() {
  await apiPost("/api/v1/notifications/read-all", {});
  return { ok: true };
}

/** Tool map for <Renderer toolProvider>. Names are the strings screens pass to Query/Mutation. */
export const toolProvider = {
  today: () => today(),
  matches,
  applications: () => applications(),
  saved: () => saved(),
  notifications: () => notifications(),
  job,
  profile: () => profile(),
  set_discoverable: setDiscoverable,
  mark_all_read: () => markAllRead(),
} satisfies Record<string, (args: Record<string, unknown>) => Promise<unknown>>;

export { toolDescriptors } from "./tool-descriptors";
