"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { EmployerLogo } from "@/components/employer/EmployerLogo";
import { Button } from "@/components/employer/ui/Button";
import { FieldLabel, Input } from "@/components/employer/ui/Input";
import { loginEmployer, EmployerApiError } from "@/lib/employer-api";
import { persistAuth } from "@/lib/employer-auth";

export default function EmployerLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/employer";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError("Add a valid email to continue");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setBusy(true);
    try {
      const payload = await loginEmployer({ email: email.trim(), password });
      persistAuth(payload);
      router.replace(next);
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Sign in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-8 px-[var(--space-screenX)] py-14">
      <div className="flex items-center gap-3">
        <EmployerLogo />
        <span
          className="text-[length:var(--fontSize-title)] font-bold tracking-[-0.03em]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Employer sign in
        </span>
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <FieldLabel htmlFor="email">Work email</FieldLabel>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <FieldLabel htmlFor="password">Password</FieldLabel>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error ? (
          <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-red)]" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
        New here?{" "}
        <Link href="/employer/register" className="font-semibold text-[color:var(--color-jade)]">
          Create employer account
        </Link>
        . Candidates use the{" "}
        <Link href="/login" className="font-semibold text-[color:var(--color-jade)]">
          mobile app
        </Link>
        .
      </p>
    </main>
  );
}