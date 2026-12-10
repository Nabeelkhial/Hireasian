"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/employer/PageHeader";
import { Button } from "@/components/employer/ui/Button";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import {
  listMessages,
  type EmployerMessage,
  EmployerApiError,
} from "@/lib/employer-api";

function channelLabel(channel: string, delivery: string) {
  if (channel === "email") {
    return delivery === "queued"
      ? "Email · queued (not sent — no ESP acknowledgement)"
      : `Email · ${delivery}`;
  }
  return channel === "in_app" ? "In-app" : channel;
}

export default function EmployerMessagesPage() {
  const { orgId } = useEmployerSession();
  const [messages, setMessages] = useState<EmployerMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listMessages(orgId);
      setMessages(res.data);
    } catch (e) {
      setError(e instanceof EmployerApiError ? e.detail : "Could not load messages");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [orgId]);

  if (loading) return <LoadingBlock label="Loading messages…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <>
      <PageHeader
        title="Messages"
        subtitle="Employer→candidate messages from your ATS relationships."
        action={
          <Link href="/employer">
            <Button variant="secondary">Overview</Button>
          </Link>
        }
      />

      <MotionSafeNote />

      {messages.length === 0 ? (
        <EmptyState
          title="No messages yet"
          description="Messages appear when your team contacts candidates with an application relationship. Email channel is stored as queued — not delivered without provider proof."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {messages.map((m) => (
            <li
              key={m.id}
              className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[length:var(--fontSize-lead)] font-semibold">
                  {m.subject ?? "Message"}
                </p>
                <p className="text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
                  {channelLabel(m.channel, m.delivery_status)}
                </p>
              </div>
              <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-ink)] line-clamp-4">
                {m.body}
              </p>
              <p className="text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
                {m.created_at ? new Date(m.created_at).toLocaleString() : ""}
                {m.candidate_id ? ` · Candidate ${m.candidate_id.slice(0, 8)}…` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function MotionSafeNote() {
  return (
    <div
      className="rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]"
      role="note"
    >
      Messages stay on OpenJobClaw. When you choose the email channel, delivery is{" "}
      <strong className="font-semibold text-[color:var(--color-ink)]">queued</strong>, not sent — we
      do not claim delivery without ESP acknowledgement.
    </div>
  );
}
