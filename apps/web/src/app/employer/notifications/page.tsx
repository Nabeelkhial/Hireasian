"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/employer/PageHeader";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import { listAudit, listMessages, type AuditEntry, type EmployerMessage, EmployerApiError } from "@/lib/employer-api";

type FeedItem =
  | { kind: "audit"; id: string; title: string; at: string | null }
  | { kind: "message"; id: string; title: string; at: string | null; body: string };

export default function NotificationsPage() {
  const { orgId } = useEmployerSession();
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!orgId) return;
    setLoading(true);
    try {
      const [audit, messages] = await Promise.all([listAudit(40, orgId), listMessages(orgId)]);
      const feed: FeedItem[] = [
        ...audit.data.map((a: AuditEntry) => ({
          kind: "audit" as const,
          id: a.id,
          title: a.action,
          at: a.created_at,
        })),
        ...messages.data.map((m: EmployerMessage) => ({
          kind: "message" as const,
          id: m.id,
          title: m.subject ?? "Message",
          at: m.created_at,
          body: m.body,
        })),
      ];
      feed.sort((a, b) => {
        const ta = a.at ? Date.parse(a.at) : 0;
        const tb = b.at ? Date.parse(b.at) : 0;
        return tb - ta;
      });
      setItems(feed);
    } catch (e) {
      setError(e instanceof EmployerApiError ? e.detail : "Could not load notifications");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [orgId]);

  if (loading) return <LoadingBlock />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle="Audit activity and in-app messages. Delivery to email is not confirmed without provider acknowledgement."
      />
      {items.length === 0 ? (
        <EmptyState
          title="Nothing here yet"
          description="Organization audit events and messages will appear when your team takes action."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li
              key={`${item.kind}-${item.id}`}
              className="rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] px-4 py-3"
            >
              <p className="text-[length:var(--fontSize-small)] font-semibold">
                {item.kind === "audit" ? "Activity" : "Message"} · {item.title}
              </p>
              {"body" in item ? (
                <p className="mt-1 line-clamp-2 text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
                  {item.body}
                </p>
              ) : null}
              <p className="mt-1 text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
                {item.at ? new Date(item.at).toLocaleString() : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}