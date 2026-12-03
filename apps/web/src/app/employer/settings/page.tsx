"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageHeader } from "@/components/employer/PageHeader";
import { Badge } from "@/components/employer/ui/Badge";
import { Button } from "@/components/employer/ui/Button";
import { FieldLabel, Input, TextArea } from "@/components/employer/ui/Input";
import { ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import {
  EmployerApiError,
  exportOrganization,
  getOrg,
  listDeletionRequests,
  patchOrg,
  requestOrgDeletion,
  requestVerification,
  type OrgDeletionRequest,
} from "@/lib/employer-api";
import { verificationBadgeVariant, verificationLabel } from "@/lib/employer-labels";

export default function SettingsPage() {
  const { orgId, refresh } = useEmployerSession();
  const [form, setForm] = useState({
    name: "",
    website: "",
    industry: "",
    company_size: "",
    headquarters: "",
    description: "",
    verification_status: "unverified",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deletions, setDeletions] = useState<OrgDeletionRequest[]>([]);
  const [deletionNote, setDeletionNote] = useState<string | null>(null);

  async function load() {
    if (!orgId) return;
    setLoading(true);
    try {
      const [{ data }, del] = await Promise.all([getOrg(orgId), listDeletionRequests(orgId)]);
      setDeletions(del.data);
      setForm({
        name: data.name ?? "",
        website: data.website ?? "",
        industry: data.industry ?? "",
        company_size: data.company_size ?? "",
        headquarters: data.headquarters ?? "",
        description: data.description ?? "",
        verification_status: data.verification_status,
      });
    } catch (e) {
      setError(e instanceof EmployerApiError ? e.detail : "Failed to load settings");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [orgId]);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!orgId) return;
    setBusy(true);
    try {
      await patchOrg(
        {
          name: form.name.trim(),
          website: form.website.trim() || null,
          industry: form.industry.trim() || null,
          company_size: form.company_size.trim() || null,
          headquarters: form.headquarters.trim() || null,
          description: form.description.trim() || null,
        },
        orgId,
      );
      setNote("Organization updated");
      await refresh();
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function onExport() {
    if (!orgId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await exportOrganization(orgId);
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `hireasian-org-${orgId}-export.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNote(res.note ?? "Export downloaded (JSON summary for this organization only)");
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  async function onRequestDeletion() {
    if (!orgId) return;
    const ok = window.confirm(
      "Submit an organization deletion request? This does not delete data immediately — ops review is required.",
    );
    if (!ok) return;
    setBusy(true);
    setError(null);
    setDeletionNote(null);
    try {
      const res = await requestOrgDeletion(orgId);
      setDeletions((prev) => {
        const exists = prev.some((p) => p.id === res.data.id);
        if (exists) return prev.map((p) => (p.id === res.data.id ? res.data : p));
        return [res.data, ...prev];
      });
      setDeletionNote(res.note ?? "Deletion request recorded — organization not deleted yet");
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  async function onVerify() {
    if (!orgId) return;
    setBusy(true);
    try {
      const res = await requestVerification(orgId);
      setForm((f) => ({ ...f, verification_status: res.data.verification_status }));
      setNote(res.note ?? "Verification requested — manual review required");
      await refresh();
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingBlock />;

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Organization profile and verification. Email domain does not prove company ownership."
      />
      <Badge tone={verificationBadgeVariant(form.verification_status)}>
        {verificationLabel(form.verification_status)}
      </Badge>

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}
      {note ? (
        <p className="rounded-[14px] bg-[color:var(--color-tint-green)] px-4 py-3 text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-green)]">
          {note}
        </p>
      ) : null}

      <form
        onSubmit={onSave}
        className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4"
      >
        <FieldLabel htmlFor="name">Company name</FieldLabel>
        <Input id="name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
        <FieldLabel htmlFor="website">Website</FieldLabel>
        <Input id="website" value={form.website} onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))} />
        <FieldLabel htmlFor="industry">Industry</FieldLabel>
        <Input id="industry" value={form.industry} onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))} />
        <FieldLabel htmlFor="size">Company size</FieldLabel>
        <Input
          id="size"
          value={form.company_size}
          onChange={(e) => setForm((f) => ({ ...f, company_size: e.target.value }))}
        />
        <FieldLabel htmlFor="hq">Headquarters</FieldLabel>
        <Input
          id="hq"
          value={form.headquarters}
          onChange={(e) => setForm((f) => ({ ...f, headquarters: e.target.value }))}
        />
        <FieldLabel htmlFor="desc">About</FieldLabel>
        <TextArea
          id="desc"
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
        />
        <Button type="submit" disabled={busy}>
          Save settings
        </Button>
      </form>

      <div className="rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4">
        <h2 className="text-[length:var(--fontSize-lead)] font-semibold">Data export</h2>
        <p className="mt-2 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
          Download a JSON summary of members, jobs, and pipeline counts for this organization. Full resume binaries are
          not included.
        </p>
        <Button className="mt-4" variant="secondary" type="button" disabled={busy} onClick={() => void onExport()}>
          Download export (JSON)
        </Button>
      </div>

      <div className="rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4">
        <h2 className="text-[length:var(--fontSize-lead)] font-semibold">Organization deletion (owners)</h2>
        <p className="mt-2 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
          Request removal from active use. This does not delete data immediately — an ops review workflow applies.
        </p>
        {deletionNote ? (
          <p className="mt-3 text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-green)]">{deletionNote}</p>
        ) : null}
        {deletions.length > 0 ? (
          <ul className="mt-3 flex flex-col gap-2 border-t border-[color:var(--color-divider)] pt-3">
            {deletions.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 text-[length:var(--fontSize-small)]">
                <span>{d.created_at ? new Date(d.created_at).toLocaleString() : d.id}</span>
                <Badge>{d.status}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">No deletion requests yet.</p>
        )}
        <Button
          className="mt-4"
          type="button"
          variant="secondary"
          disabled={busy || deletions.some((d) => d.status === "pending")}
          onClick={() => void onRequestDeletion()}
        >
          Request organization deletion
        </Button>
      </div>

      <div className="rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4">
        <h2 className="text-[length:var(--fontSize-lead)] font-semibold">Verification</h2>
        <p className="mt-2 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
          Request manual verification before publishing jobs broadly. Unverified orgs have listings held in pending
          review.
        </p>
        <Button className="mt-4" variant="secondary" disabled={busy || form.verification_status === "verified"} onClick={() => void onVerify()}>
          Request verification
        </Button>
      </div>
    </>
  );
}