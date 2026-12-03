"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { EmployerLogo } from "@/components/employer/EmployerLogo";
import { Button } from "@/components/employer/ui/Button";
import { FieldLabel, Input } from "@/components/employer/ui/Input";
import { registerEmployer, EmployerApiError } from "@/lib/employer-api";
import { persistAuth } from "@/lib/employer-auth";

export default function EmployerRegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    email: "",
    password: "",
    first: "",
    last: "",
    company_name: "",
    website: "",
    industry: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function setField(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.company_name.trim().length < 2) {
      setError("Add your company name to continue");
      return;
    }
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setBusy(true);
    try {
      const payload = await registerEmployer({
        email: form.email.trim(),
        password: form.password,
        first: form.first.trim() || undefined,
        last: form.last.trim() || undefined,
        company_name: form.company_name.trim(),
        website: form.website.trim() || undefined,
        industry: form.industry.trim() || undefined,
      });
      persistAuth(payload);
      router.replace("/employer/onboarding");
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Registration failed");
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
          Register your company
        </span>
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <FieldLabel htmlFor="company_name">Company name</FieldLabel>
        <Input
          id="company_name"
          value={form.company_name}
          onChange={(e) => setField("company_name", e.target.value)}
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="first">First name</FieldLabel>
            <Input id="first" value={form.first} onChange={(e) => setField("first", e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="last">Last name</FieldLabel>
            <Input id="last" value={form.last} onChange={(e) => setField("last", e.target.value)} />
          </div>
        </div>
        <FieldLabel htmlFor="email">Work email</FieldLabel>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => setField("email", e.target.value)}
          required
        />
        <FieldLabel htmlFor="password">Password</FieldLabel>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => setField("password", e.target.value)}
          required
        />
        <FieldLabel htmlFor="website" hint="Optional — email domain is not proof of ownership">
          Company website
        </FieldLabel>
        <Input
          id="website"
          type="url"
          placeholder="https://"
          value={form.website}
          onChange={(e) => setField("website", e.target.value)}
        />
        <FieldLabel htmlFor="industry">Industry</FieldLabel>
        <Input id="industry" value={form.industry} onChange={(e) => setField("industry", e.target.value)} />
        {error ? (
          <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-red)]" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
        Already registered?{" "}
        <Link href="/employer/login" className="font-semibold text-[color:var(--color-jade)]">
          Sign in
        </Link>
      </p>
    </main>
  );
}