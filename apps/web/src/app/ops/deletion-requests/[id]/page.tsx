"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Badge } from "@/components/employer/ui/Badge";
import { Button } from "@/components/employer/ui/Button";
import { FieldLabel, Input, TextArea } from "@/components/employer/ui/Input";
import { ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import {
  OpsApiError,
  assignDeletionRequest,
  decideDeletionRequest,
  getDeletionRequest,
  type OpsAuditHistoryItem,
  type OpsDeletionRequest,
} from "@/lib/ops-api";

export default function OpsDeletionRequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [row, setRow] = useState<OpsDeletionRequest | null>(null);
  const [history, setHistory] = useState<OpsAuditHistoryItem[]>([]);
  const [detailNote, setDetailNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assignee, setAssignee] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionNote, setActionNote] = useState<string | null>(null);

  async function load() {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getDeletionRequest(id);
      setRow(res.data);
      setHistory(res.history);
      setDetailNote(res.note ?? null);
      setAssignee(res.data.assigned_to ?? "");
    } catch (e) {
      setError(e instanceof OpsApiError ? e.detail : "Could not load request");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [id]);

  async function onAssign(e: FormEvent) {
    e.preventDefault();
    if (!id || !assignee.trim()) return;
    setBusy(true);
    setActionNote(null);
    try {
      const res = await assignDeletionRequest(id, assignee.trim());
      setRow(res.data);
      setActionNote("Assigned");
      await load();
    } catch (err) {
      setError(err instanceof OpsApiError ? err.detail : "Assign failed");
    } finally {
      setBusy(false);
    }
  }

  async function onDecide(decision: "approve" | "reject") {
    if (!id) return;
    if (reason.trim().length < 8) {
      setError("Reason is required (at least 8 characters)");
      return;
    }
    if (!confirmed) {
      setError('Confirm you understand this does not hard-delete data');
      return;
    }
    setBusy(true);
    setError(null);
    setActionNote(null);
    try {
      const res = await decideDeletionRequest(id, {
        decision,
        reason: reason.trim(),
        reviewed_by: assignee.trim() || "ops",
      });
      setRow(res.data);
      setActionNote(res.note ?? `Decision recorded: ${decision}`);
      await load();
    } catch (err) {
      setError(err instanceof OpsApiError ? err.detail : "Decision failed");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingBlock />;
  if (error && !row) {
    return (
      <main className="mx-auto max-w-3xl px-[var(--space-screenX)] py-10">
        <ErrorState message={error} onRetry={() => void load()} />
      </main>
    );
  }
  if (!row) return null;

  const decided = row.status === "approved" || row.status === "rejected";

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-[var(--space-screenX)] py-10">
      <header>
        <Link
          href="/ops/deletion-requests"
          className="text-[length:var(--fontSize-small)] font-semibold text-[color:var(--color-jade)]"
        >
          ← Deletion requests
        </Link>
        <h1
          className="mt-2 text-[length:var(--fontSize-title)] font-bold tracking-[-0.03em]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {row.organization_name ?? "Organization deletion"}
        </h1>
        <div className="mt-2 flex flex-wrap gap-2">
          <Badge tone={row.status === "approved" ? "green" : row.status === "rejected" ? "jade" : "amber"}>
            {row.status}
          </Badge>
          {row.organization_deleted ? (
            <Badge tone="amber">Flagged deleted</Badge>
          ) : (
            <Badge>Data retained in product</Badge>
          )}
        </div>
        {detailNote ? (
          <p className="mt-3 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">{detailNote}</p>
        ) : null}
      </header>

      <section className="rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4 text-[length:var(--fontSize-small)]">
        <dl className="grid gap-2 sm:grid-cols-2">
          <div>
            <dt className="text-[color:var(--color-muted)]">Request ID</dt>
            <dd className="break-all font-mono text-[12px]">{row.id}</dd>
          </div>
          <div>
            <dt className="text-[color:var(--color-muted)]">Organization ID</dt>
            <dd className="break-all font-mono text-[12px]">{row.organization_id}</dd>
          </div>
          <div>
            <dt className="text-[color:var(--color-muted)]">Requested</dt>
            <dd>{row.created_at ? new Date(row.created_at).toLocaleString() : "—"}</dd>
          </div>
          <div>
            <dt className="text-[color:var(--color-muted)]">Reviewed</dt>
            <dd>
              {row.reviewed_at ? `${new Date(row.reviewed_at).toLocaleString()} by ${row.reviewed_by}` : "—"}
            </dd>
          </div>
        </dl>
        {row.reviewer_notes ? (
          <p className="mt-3 border-t border-[color:var(--color-divider)] pt-3 text-[color:var(--color-muted)]">
            Notes: {row.reviewer_notes}
          </p>
        ) : null}
      </section>

      {history.length > 0 ? (
        <section className="rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4">
          <h2 className="text-[length:var(--fontSize-label)] font-semibold uppercase text-[color:var(--color-muted)]">
            Audit history
          </h2>
          <ul className="mt-2 flex max-h-64 flex-col gap-2 overflow-auto text-[length:var(--fontSize-small)]">
            {history.map((h) => (
              <li key={h.id}>
                <span className="font-semibold">{h.action}</span>
                {h.created_at ? (
                  <span className="text-[color:var(--color-muted)]"> · {new Date(h.created_at).toLocaleString()}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <form onSubmit={onAssign} className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4">
        <h2 className="text-[length:var(--fontSize-lead)] font-semibold">Assign</h2>
        <FieldLabel htmlFor="assignee">Assigned to</FieldLabel>
        <Input id="assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)} />
        <Button type="submit" variant="secondary" disabled={busy || !assignee.trim()}>
          Save assignment
        </Button>
      </form>

      {!decided ? (
        <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4">
          <h2 className="text-[length:var(--fontSize-lead)] font-semibold">Approve or reject</h2>
          <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
            Records a decision for retention policy follow-up. No hard-delete action is available here.
          </p>
          <FieldLabel htmlFor="reason">Reason (required)</FieldLabel>
          <TextArea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} required minLength={8} />
          <label className="flex min-h-[var(--size-touch)] cursor-pointer items-start gap-3 text-[length:var(--fontSize-small)]">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            <span>I understand this does not hard-delete organization data from the database.</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy} onClick={() => void onDecide("approve")}>
              Approve request
            </Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => void onDecide("reject")}>
              Reject request
            </Button>
          </div>
        </section>
      ) : null}

      {error ? (
        <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-red)]" role="alert">
          {error}
        </p>
      ) : null}
      {actionNote ? (
        <p className="rounded-[14px] bg-[color:var(--color-tint-green)] px-4 py-3 text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-green)]">
          {actionNote}
        </p>
      ) : null}
    </main>
  );
}