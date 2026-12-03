"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageHeader } from "@/components/employer/PageHeader";
import { Badge } from "@/components/employer/ui/Badge";
import { Button } from "@/components/employer/ui/Button";
import { FieldLabel, Input } from "@/components/employer/ui/Input";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import { createInvite, listMembers, EmployerApiError } from "@/lib/employer-api";

type Member = {
  id: string;
  email: string;
  first: string;
  last: string;
  role: string;
  membership_id: string;
};

export default function TeamPage() {
  const { orgId } = useEmployerSession();
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("recruiter");
  const [inviteNote, setInviteNote] = useState<string | null>(null);
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!orgId) return;
    setLoading(true);
    try {
      const res = await listMembers(orgId);
      setMembers(res.data);
    } catch (e) {
      setError(e instanceof EmployerApiError ? e.detail : "Could not load team");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [orgId]);

  async function onInvite(e: FormEvent) {
    e.preventDefault();
    if (!orgId || !email.trim()) return;
    setBusy(true);
    setError(null);
    setInviteNote(null);
    try {
      const res = await createInvite(email.trim(), role, orgId);
      setInviteNote(res.note ?? "Invite created");
      setInviteToken(res.data.token);
      setEmail("");
      await load();
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Invite failed");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingBlock />;

  return (
    <>
      <PageHeader title="Team" subtitle="Members and invites for this organization." />
      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      <form
        onSubmit={onInvite}
        className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4"
      >
        <FieldLabel htmlFor="inviteEmail">Invite by email</FieldLabel>
        <Input
          id="inviteEmail"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <FieldLabel htmlFor="role">Role</FieldLabel>
        <select
          id="role"
          className="min-h-[var(--size-touch)] rounded-[var(--radius-input)] border border-[color:var(--color-line)] px-3"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="recruiter">Recruiter</option>
          <option value="hiring_manager">Hiring manager</option>
          <option value="admin">Admin</option>
        </select>
        <Button type="submit" disabled={busy || !email.trim()}>
          {busy ? "Sending…" : "Create invite"}
        </Button>
        {inviteNote ? (
          <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-green)]">{inviteNote}</p>
        ) : null}
        {inviteToken ? (
          <p className="break-all text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
            Share token (email delivery not confirmed): {inviteToken}
          </p>
        ) : null}
      </form>

      {members.length === 0 ? (
        <EmptyState title="No members loaded" description="You should see at least yourself after signup." />
      ) : (
        <ul className="flex flex-col gap-2">
          {members.map((m) => (
            <li
              key={m.membership_id}
              className="flex items-center justify-between rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] px-4 py-3"
            >
              <div>
                <p className="font-semibold">
                  {m.first || m.last ? `${m.first} ${m.last}`.trim() : m.email}
                </p>
                <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">{m.email}</p>
              </div>
              <Badge tone="jade">{m.role}</Badge>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}