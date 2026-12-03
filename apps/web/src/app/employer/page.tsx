"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import { PageHeader } from "@/components/employer/PageHeader";
import { Badge } from "@/components/employer/ui/Badge";
import { Button } from "@/components/employer/ui/Button";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import {
  fetchDashboard,
  fetchOrgActivation,
  listApplicants,
  type DashboardSnapshot,
  type EmployerJob,
  EmployerApiError,
} from "@/lib/employer-api";
import { postingStatusLabel } from "@/lib/employer-labels";

type JobApplicants = { job: EmployerJob; count: number };

export default function EmployerDashboardPage() {
  const { orgId, org } = useEmployerSession();
  const [data, setData] = useState<DashboardSnapshot | null>(null);
  const [topJobs, setTopJobs] = useState<JobApplicants[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [nextStep, setNextStep] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<string | null>(null);

  async function load() {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const snap = await fetchDashboard(orgId);
      setData(snap);
      try {
        const act = await fetchOrgActivation(orgId);
        setNextStep(act.data.next_step);
        setVerificationStatus(act.data.verification_status);
      } catch {
        setNextStep(null);
      }
      const published = snap.jobs.filter((j) => j.posting_status === "published" || j.is_active);
      const counts: JobApplicants[] = [];
      for (const job of published.slice(0, 6)) {
        try {
          const apps = await listApplicants(job.id, orgId);
          counts.push({ job, count: apps.meta.count });
        } catch {
          counts.push({ job, count: 0 });
        }
      }
      counts.sort((a, b) => b.count - a.count);
      setTopJobs(counts);
      setSelectedJobId((prev) => prev ?? counts[0]?.job.id ?? snap.jobs[0]?.id ?? null);
    } catch (e) {
      setError(e instanceof EmployerApiError ? e.detail : "Could not load dashboard");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [orgId]);

  const pipeline = data?.analytics?.pipeline_stages ?? {};
  const totalApplicants = Object.values(pipeline).reduce((a, b) => a + b, 0);
  const selected = topJobs.find((j) => j.job.id === selectedJobId) ?? topJobs[0];

  if (loading) return <LoadingBlock label="Loading overview…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const publishedJobs = data?.jobs.filter((j) => j.posting_status === "published").length ?? 0;
  const draftJobs = data?.jobs.filter((j) => j.posting_status === "draft").length ?? 0;

  return (
    <>
      <PageHeader
        title="Overview"
        subtitle={org ? `${org.name} · ranked applicants from your live jobs` : undefined}
        action={
          <Link href="/employer/jobs/new">
            <Button variant="secondary">New job</Button>
          </Link>
        }
      />

      {nextStep ? (
        <div className="rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4 text-[length:var(--fontSize-small)]">
          <p className="font-semibold text-[color:var(--color-ink)]">Next guided step</p>
          <p className="mt-1 text-[color:var(--color-muted)]">
            {nextStep === "verification"
              ? `Organization is ${verificationStatus ?? "unverified"} — submit verification before live publish.`
              : nextStep === "first_job"
                ? "Create your first job draft from confirmed open roles only."
                : nextStep === "publish"
                  ? "Publish when verified — unverified posts stay in pending review."
                  : nextStep === "review_applicants"
                    ? "No applicants yet — empty is honest; we never invent candidates."
                    : `Continue: ${nextStep.replaceAll("_", " ")}`}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {nextStep === "verification" ? (
              <Link href="/employer/settings">
                <Button variant="secondary">Verification</Button>
              </Link>
            ) : null}
            {nextStep === "first_job" || nextStep === "publish" ? (
              <Link href="/employer/jobs/new">
                <Button variant="secondary">Jobs</Button>
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      {topJobs.length === 0 && (data?.jobs.length ?? 0) === 0 ? (
        <EmptyState
          title="No jobs yet"
          description="Create a draft job, then publish when your org is ready. Metrics appear here from real applicant data."
          action={
            <Link href="/employer/jobs/new">
              <Button>Create job</Button>
            </Link>
          }
        />
      ) : (
        <>
          {topJobs.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {topJobs.map(({ job, count }) => (
                <button
                  key={job.id}
                  type="button"
                  aria-pressed={selectedJobId === job.id}
                  onClick={() => setSelectedJobId(job.id)}
                  className={`min-h-10 rounded-[20px] border px-3.5 text-[length:var(--fontSize-small)] font-medium transition ${
                    selectedJobId === job.id
                      ? "border-[color:var(--color-ink)] bg-[color:var(--color-ink)] text-[color:var(--color-paper)]"
                      : "border-[color:var(--color-line)] bg-[color:var(--color-surface)] text-[color:var(--color-ink)]"
                  }`}
                >
                  {job.title} · {count}
                </button>
              ))}
            </div>
          ) : null}

          {data?.analytics ? (
            <section
              className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4"
              aria-label="Analytics"
            >
              <h2 className="text-[length:var(--fontSize-label)] font-semibold uppercase tracking-wide text-[color:var(--color-muted)]">
                Analytics
              </h2>
              <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
                {data.analytics.privacy ?? "Aggregates only — counts from real employer events."}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {Object.entries(data.analytics.event_counts ?? {})
                  .slice(0, 4)
                  .map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-xl border border-[color:var(--color-line)] p-3"
                    >
                      <p
                        className="text-[22px] font-bold text-[color:var(--color-jade)]"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        {value}
                      </p>
                      <p className="text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
                        {label.replaceAll("_", " ")}
                      </p>
                    </div>
                  ))}
                {Object.keys(data.analytics.event_counts ?? {}).length === 0 ? (
                  <p className="col-span-full text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
                    No events yet — zeros are honest.
                  </p>
                ) : null}
              </div>
              <Link href="/employer/messages" className="text-[length:var(--fontSize-small)] font-semibold text-[color:var(--color-jade)]">
                Open messages inbox →
              </Link>
            </section>
          ) : null}

          <section className="flex flex-col gap-3 rounded-[var(--radius-card)] bg-[color:var(--color-ink)] p-5 text-[color:var(--color-paper)]">
            <p className="text-[length:var(--fontSize-label)] font-semibold uppercase tracking-wide text-[color:var(--color-jade-bright)]">
              Pipeline snapshot
            </p>
            <p
              className="text-[22px] font-semibold leading-tight"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {selected
                ? `${selected.count} applicants${selected.job.title ? ` for ${selected.job.title}` : ""}`
                : `${totalApplicants} applicants across jobs`}
            </p>
            <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["Published jobs", String(publishedJobs)],
                ["Draft jobs", String(draftJobs)],
                ["In pipeline", String(totalApplicants)],
                ["Shortlisted", String(pipeline.shortlisted ?? 0)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl bg-[color:var(--color-ink)]/80 p-3 ring-1 ring-white/10"
                  style={{ background: "color-mix(in srgb, var(--color-ink) 92%, white)" }}
                >
                  <p
                    className="text-[22px] font-bold text-[color:var(--color-jade-bright)]"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    {value}
                  </p>
                  <p className="text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">{label}</p>
                </div>
              ))}
            </div>
            <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
              AI suggests order on mobile; your team makes every decision. No automatic rejections on the web.
            </p>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-[length:var(--fontSize-label)] font-semibold uppercase tracking-wide text-[color:var(--color-muted)]">
              Active jobs
            </h2>
            <div className="flex flex-col gap-3">
              {(data?.jobs ?? []).slice(0, 8).map((job) => (
                <article
                  key={job.id}
                  className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-[length:var(--fontSize-lead)] font-semibold">{job.title}</p>
                    <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
                      {job.location ?? "Location TBD"} · {postingStatusLabel(job.posting_status)}
                      {job.ownership === "sourced" ? " · Sourced (read-only)" : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={job.posting_status === "published" ? "green" : "neutral"}>
                      {postingStatusLabel(job.posting_status)}
                    </Badge>
                    <Link href={`/employer/jobs/${job.id}`}>
                      <Button variant="secondary">Open</Button>
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {data?.recentAudit.length ? (
            <section className="flex flex-col gap-3">
              <h2 className="text-[length:var(--fontSize-label)] font-semibold uppercase tracking-wide text-[color:var(--color-muted)]">
                Recent activity
              </h2>
              <div className="overflow-hidden rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)]">
                {data.recentAudit.slice(0, 5).map((row) => (
                  <div
                    key={row.id}
                    className="flex flex-col gap-0.5 border-b border-[color:var(--color-divider)] px-4 py-3 last:border-0"
                  >
                    <p className="text-[length:var(--fontSize-small)] font-semibold">{row.action}</p>
                    <p className="text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
                      {row.created_at ? new Date(row.created_at).toLocaleString() : ""}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </>
  );
}