"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import { PageHeader } from "@/components/employer/PageHeader";
import { Badge } from "@/components/employer/ui/Badge";
import { Button } from "@/components/employer/ui/Button";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import { listJobs, type EmployerJob, EmployerApiError } from "@/lib/employer-api";
import { postingStatusLabel } from "@/lib/employer-labels";

export default function EmployerJobsPage() {
  const { orgId } = useEmployerSession();
  const [jobs, setJobs] = useState<EmployerJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!orgId) return;
    setLoading(true);
    try {
      const { data } = await listJobs(orgId);
      setJobs(data);
    } catch (e) {
      setError(e instanceof EmployerApiError ? e.detail : "Failed to load jobs");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [orgId]);

  if (loading) return <LoadingBlock />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <>
      <PageHeader
        title="Jobs"
        subtitle="Employer-owned postings only. Sourced listings are not editable here."
        action={
          <Link href="/employer/jobs/new">
            <Button>New job</Button>
          </Link>
        }
      />
      {jobs.length === 0 ? (
        <EmptyState
          title="No jobs"
          description="Start with a draft. Publish when description is ready — unverified orgs go to pending review."
          action={
            <Link href="/employer/jobs/new">
              <Button>Create draft</Button>
            </Link>
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {jobs.map((job) => (
            <li
              key={job.id}
              className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="text-[length:var(--fontSize-lead)] font-semibold">{job.title}</p>
                <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
                  {job.location ?? "Remote / TBD"} · {job.employment_type ?? "Type TBD"}
                </p>
                {job.ownership === "sourced" ? (
                  <p className="mt-1 text-[length:var(--fontSize-label)] text-[color:var(--color-on-tint-amber)]">
                    Sourced job — read-only in this portal
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={job.posting_status === "published" ? "green" : "neutral"}>
                  {postingStatusLabel(job.posting_status)}
                </Badge>
                <Link href={`/employer/jobs/${job.id}`}>
                  <Button variant="secondary">Manage</Button>
                </Link>
                <Link href={`/employer/jobs/${job.id}/pipeline`}>
                  <Button variant="ghost">Pipeline</Button>
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}