"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import { PageHeader } from "@/components/employer/PageHeader";
import { Button } from "@/components/employer/ui/Button";
import { FieldLabel, Input, TextArea } from "@/components/employer/ui/Input";
import { ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import { getOrg, patchOrg, EmployerApiError } from "@/lib/employer-api";
import { Badge } from "@/components/employer/ui/Badge";
import { verificationBadgeVariant, verificationLabel } from "@/lib/employer-labels";

export default function EmployerOnboardingPage() {
  const router = useRouter();
  const { orgId, org, refresh, loading: sessionLoading } = useEmployerSession();
  const [form, setForm] = useState({
    name: "",
    website: "",
    industry: "",
    company_size: "",
    headquarters: "",
    description: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    void (async () => {
      try {
        const { data } = await getOrg(orgId);
        setForm({
          name: data.name ?? "",
          website: data.website ?? "",
          industry: data.industry ?? "",
          company_size: data.company_size ?? "",
          headquarters: data.headquarters ?? "",
          description: data.description ?? "",
        });
      } catch (e) {
        setLoadError(e instanceof EmployerApiError ? e.detail : "Could not load organization");
      }
    })();
  }, [orgId]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!orgId) return;
    setBusy(true);
    setError(null);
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
      await refresh();
      router.replace("/employer");
    } catch (e) {
      setError(e instanceof EmployerApiError ? e.detail : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  if (sessionLoading) return <LoadingBlock />;

  if (loadError) {
    return <ErrorState message={loadError} onRetry={() => window.location.reload()} />;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-[var(--space-screenX)] py-10">
      <PageHeader
        title="Polish your profile"
        subtitle="Help candidates understand your company. Verification is manual — email domain is not proof of ownership."
      />
      {org ? (
        <Badge tone={verificationBadgeVariant(org.verification_status)}>
          {verificationLabel(org.verification_status)}
        </Badge>
      ) : null}
      <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-[var(--space-card)]">
        <FieldLabel htmlFor="name">Display name</FieldLabel>
        <Input id="name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
        <FieldLabel htmlFor="website">Website</FieldLabel>
        <Input id="website" value={form.website} onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))} />
        <FieldLabel htmlFor="industry">Industry</FieldLabel>
        <Input id="industry" value={form.industry} onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))} />
        <FieldLabel htmlFor="size">Company size</FieldLabel>
        <Input
          id="size"
          placeholder="e.g. 51–200"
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
        {error ? (
          <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-red)]">{error}</p>
        ) : null}
        <Button type="submit" disabled={busy || !form.name.trim()} className="w-full">
          {busy ? "Saving…" : "Continue to overview"}
        </Button>
      </form>
      <Link href="/employer" className="text-center text-[length:var(--fontSize-small)] font-semibold text-[color:var(--color-jade)]">
        Skip for now
      </Link>
    </main>
  );
}