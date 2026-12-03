"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/employer/PageHeader";
import { Badge } from "@/components/employer/ui/Badge";
import { Button } from "@/components/employer/ui/Button";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import {
  EmployerApiError,
  listOrgInterviews,
  type Interview,
} from "@/lib/employer-api";
import { formatInterviewWhen } from "@/lib/interview-datetime";

type WhenFilter = "all" | "upcoming" | "past";

const TABS: { id: WhenFilter; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "all", label: "All" },
];

function statusTone(status: string): "jade" | "green" | "amber" | undefined {
  if (status === "scheduled") return "jade";
  if (status === "completed") return "green";
  if (status === "cancelled") return "amber";
  return undefined;
}

function typeLabel(t: string): string {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export default function EmployerInterviewsPage() {
  const { orgId } = useEmployerSession();
  const [when, setWhen] = useState<WhenFilter>("upcoming");
  const [items, setItems] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listOrgInterviews(orgId, when);
      setItems(res.data);
    } catch (e) {
      setError(e instanceof EmployerApiError ? e.detail : "Could not load interviews");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [orgId, when]);

  return (
    <>
      <PageHeader
        title="Interviews"
        subtitle="Org-wide schedule. No Google or Outlook sync; calendar invitations are not emailed without a configured provider."
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Interview time filter">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={when === tab.id}
            className={`min-h-[var(--size-touch)] rounded-[var(--radius-button)] px-4 text-[length:var(--fontSize-small)] font-semibold transition ${
              when === tab.id
                ? "bg-[color:var(--color-ink)] text-[color:var(--color-paper)]"
                : "border border-[color:var(--color-line)] bg-[color:var(--color-surface)] text-[color:var(--color-ink)] hover:bg-[color:var(--color-paper)]"
            }`}
            onClick={() => setWhen(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? <LoadingBlock /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      {!loading && !error && items.length === 0 ? (
        <EmptyState
          title="No interviews in this view"
          description="Schedule interviews from a candidate’s ATS review page when you move them forward."
        />
      ) : null}

      {!loading && !error && items.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {items.map((iv) => {
            const app = iv.application;
            const atsId = app?.ats_id ?? iv.ats_application_id;
            return (
              <li
                key={iv.id}
                className="shrink-0 rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p
                      className="text-[length:var(--fontSize-lead)] font-semibold"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {app?.candidate_label ?? "Candidate"}
                    </p>
                    <p className="mt-0.5 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
                      {app?.job_title ?? "Role"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={statusTone(iv.status)}>{iv.status}</Badge>
                    <Badge>{typeLabel(iv.interview_type)}</Badge>
                  </div>
                </div>
                <p className="mt-3 text-[length:var(--fontSize-small)]">
                  {formatInterviewWhen(iv.scheduled_at, iv.timezone, iv.ends_at)}
                </p>
                <Link
                  href={`/employer/ats/${atsId}`}
                  className="mt-4 inline-flex min-h-[var(--size-touch)] items-center text-[length:var(--fontSize-small)] font-semibold text-[color:var(--color-jade)]"
                >
                  Open candidate review
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}

      {!loading ? (
        <Button type="button" variant="secondary" onClick={() => void load()}>
          Refresh
        </Button>
      ) : null}
    </>
  );
}