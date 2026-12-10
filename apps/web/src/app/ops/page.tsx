"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/employer/ui/Button";
import { FieldLabel, Input } from "@/components/employer/ui/Input";
import {
  OPS_TOKEN_STORAGE_KEY,
  getOpsToken,
  setOpsToken,
  clearOpsToken,
} from "@/lib/ops-api";

export default function OpsHomePage() {
  const [token, setToken] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const existing = getOpsToken();
    if (existing) {
      setToken(existing);
      setSaved(true);
    }
  }, []);

  function onSave(e: FormEvent) {
    e.preventDefault();
    setOpsToken(token);
    setSaved(true);
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-6 px-[var(--space-screenX)] py-10">
      <header>
        <h1
          className="text-[length:var(--fontSize-title)] font-bold tracking-[-0.03em]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          OpenJobClaw Ops
        </h1>
        <p className="mt-2 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
          Internal tools only. Uses <code className="text-[length:var(--fontSize-label)]">X-Ops-Token</code> — not
          employer login.
        </p>
      </header>

      <form
        onSubmit={onSave}
        className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4"
      >
        <FieldLabel htmlFor="ops-token">Ops token</FieldLabel>
        <Input
          id="ops-token"
          type="password"
          autoComplete="off"
          value={token}
          onChange={(e) => {
            setToken(e.target.value);
            setSaved(false);
          }}
          placeholder="Stored in sessionStorage for this tab"
        />
        <p className="text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
          Key: <code>{OPS_TOKEN_STORAGE_KEY}</code>
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Save token</Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              clearOpsToken();
              setToken("");
              setSaved(false);
            }}
          >
            Clear
          </Button>
        </div>
        {saved ? (
          <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-green)]">
            Token saved for this browser session.
          </p>
        ) : null}
      </form>

      <nav className="flex flex-col gap-2" aria-label="Ops sections">
        <Link
          href="/ops/deletion-requests"
          className="min-h-[var(--size-touch)] rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] px-4 py-3 text-[length:var(--fontSize-small)] font-semibold text-[color:var(--color-jade)]"
        >
          Organization deletion requests
        </Link>
      </nav>
    </main>
  );
}