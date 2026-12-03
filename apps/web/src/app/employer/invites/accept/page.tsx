"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/employer/PageHeader";
import { Button } from "@/components/employer/ui/Button";
import { FieldLabel, Input } from "@/components/employer/ui/Input";
import { ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import { employerFetch, EmployerApiError } from "@/lib/employer-api";
import { getEmployerToken } from "@/lib/employer-auth";

function AcceptInviteForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [token, setToken] = useState(params.get("token") || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signedIn = Boolean(getEmployerToken());

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = token.trim();
    if (!trimmed) {
      setError("Paste the invite token from your invitation.");
      return;
    }
    if (!getEmployerToken()) {
      setError("Sign in with the invited email first, then accept.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await employerFetch(
        `/invites/accept?token=${encodeURIComponent(trimmed)}`,
        { method: "POST" },
      );
      router.replace("/employer/team");
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Could not accept invite");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-6 py-10">
      <PageHeader
        title="Accept team invite"
        subtitle="Sign in with the invited work email, then submit the invite token. Email delivery may be blocked until Resend is configured."
      />
      {!signedIn ? (
        <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
          <Link className="underline" href="/employer/login">
            Sign in
          </Link>{" "}
          or{" "}
          <Link className="underline" href="/employer/register">
            create an employer account
          </Link>{" "}
          with the invited email first.
        </p>
      ) : null}
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <FieldLabel htmlFor="token">Invite token</FieldLabel>
        <Input
          id="token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          autoComplete="off"
          required
        />
        <Button type="submit" disabled={busy || !signedIn}>
          {busy ? "Accepting…" : "Accept invite"}
        </Button>
      </form>
      {error ? <ErrorState message={error} onRetry={() => setError(null)} /> : null}
    </main>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<LoadingBlock label="Loading invite…" />}>
      <AcceptInviteForm />
    </Suspense>
  );
}
