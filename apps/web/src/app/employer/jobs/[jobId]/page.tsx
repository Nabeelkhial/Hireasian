"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  JobFormFields,
  formToPayload,
  jobToForm,
  type JobFormState,
  emptyJobForm,
} from "@/components/employer/JobFormFields";
import { PageHeader } from "@/components/employer/PageHeader";
import { Badge } from "@/components/employer/ui/Badge";
import { Button } from "@/components/employer/ui/Button";
import { ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import {
  getJobById,
  jobAction,
  updateJob,
  type EmployerJob,
  type JobLifecycleAction,
  EmployerApiError,
} from "@/lib/employer-api";
import { postingStatusLabel } from "@/lib/employer-labels";

const ACTIONS: { action: JobLifecycleAction; label: string }[] = [
  { action: "publish", label: "Publish" },
  { action: "pause", label: "Pause" },
  { action: "reopen", label: "Reopen" },
  { action: "close", label: "Close" },
  { action: "archive", label: "Archive" },
  { action: "duplicate", label: "Duplicate" },
];

export default function JobDetailPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const { orgId, org } = useEmployerSession();
  const [job, setJob] = useState<EmployerJob | null>(null);
  const [form, setForm] = useState<JobFormState>(emptyJobForm());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!orgId || !jobId) return;
    setLoading(true);
    try {
      const found = await getJobById(jobId, orgId);
      if (!found) {
        setError("Job not found");
        setJob(null);
      } else {
        setJob(found);
        setForm(jobToForm(found));
      }
    } catch (e) {
      setError(e instanceof EmployerApiError ? e.detail : "Failed to load job");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [orgId, jobId]);

  const readOnly = job?.ownership === "sourced";

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!job || !orgId || readOnly) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await updateJob(job.id, { ...formToPayload(form), title: form.title.trim() }, orgId);
      setJob(data);
      setNote("Saved");
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function onAction(action: JobLifecycleAction) {
    if (!job || !orgId || readOnly) return;
    setBusy(true);
    setNote(null);
    setError(null);
    try {
      const res = await jobAction(job.id, action, orgId);
      setJob(res.data);
      setNote(res.note ?? `Action: ${action}`);
      if (action === "duplicate") {
        window.location.href = `/employer/jobs/${res.data.id}`;
      }
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingBlock />;
  if (error && !job) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!job) return null;

  return (
    <>
      <PageHeader
        title={job.title}
        subtitle={`Status: ${postingStatusLabel(job.posting_status)}`}
        action={
          <Link href={`/employer/jobs/${job.id}/pipeline`}>
            <Button variant="secondary">View pipeline</Button>
          </Link>
        }
      />
      <div className="flex flex-wrap gap-2">
        <Badge>{postingStatusLabel(job.posting_status)}</Badge>
        {org ? <Badge tone="neutral">Org {org.verification_status}</Badge> : null}
        {readOnly ? <Badge tone="amber">Sourced — read-only</Badge> : null}
      </div>

      {note ? (
        <p className="rounded-[14px] bg-[color:var(--color-tint-green)] px-4 py-3 text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-green)]">
          {note}
        </p>
      ) : null}

      <form
        onSubmit={onSave}
        className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-[var(--space-card)]"
      >
        <JobFormFields form={form} onChange={setForm} disabled={readOnly} />
        {error ? (
          <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-red)]">{error}</p>
        ) : null}
        <Button type="submit" disabled={busy || readOnly || !form.title.trim()}>
          {busy ? "Saving…" : "Save changes"}
        </Button>
      </form>

      <section className="flex flex-col gap-3">
        <h2 className="text-[length:var(--fontSize-label)] font-semibold uppercase tracking-wide text-[color:var(--color-muted)]">
          Lifecycle
        </h2>
        <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
          Unverified organizations are held in pending review on publish — not auto-listed.
        </p>
        <div className="flex flex-wrap gap-2">
          {ACTIONS.map(({ action, label }) => (
            <Button
              key={action}
              variant="secondary"
              disabled={readOnly || busy}
              onClick={() => void onAction(action)}
            >
              {label}
            </Button>
          ))}
        </div>
      </section>

      <section className="rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4">
        <h2 className="text-[length:var(--fontSize-label)] font-semibold uppercase tracking-wide text-[color:var(--color-muted)]">
          Preview
        </h2>
        <p className="mt-2 whitespace-pre-wrap text-[length:var(--fontSize-body)]">
          {form.description_text || "No description yet."}
        </p>
      </section>
    </>
  );
}