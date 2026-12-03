"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { JobFormFields, emptyJobForm, formToPayload } from "@/components/employer/JobFormFields";
import { PageHeader } from "@/components/employer/PageHeader";
import { Button } from "@/components/employer/ui/Button";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import { createJob, EmployerApiError } from "@/lib/employer-api";

export default function NewJobPage() {
  const router = useRouter();
  const { orgId } = useEmployerSession();
  const [form, setForm] = useState(emptyJobForm());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!orgId) return;
    if (!form.title.trim()) {
      setError("Add a job title to continue");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data } = await createJob({ ...formToPayload(form), title: form.title.trim() }, orgId);
      router.replace(`/employer/jobs/${data.id}`);
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Could not create job");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="New job" subtitle="Creates a draft employer-owned listing." />
      <form
        onSubmit={onSubmit}
        className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-[var(--space-card)]"
      >
        <JobFormFields form={form} onChange={setForm} />
        {error ? (
          <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-red)]">{error}</p>
        ) : null}
        <Button type="submit" disabled={busy || !form.title.trim()}>
          {busy ? "Saving draft…" : "Save draft"}
        </Button>
      </form>
    </>
  );
}