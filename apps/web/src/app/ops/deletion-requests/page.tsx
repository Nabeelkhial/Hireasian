"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/employer/ui/Badge";
import { FieldLabel, Input } from "@/components/employer/ui/Input";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import {
  OpsApiError,
  getOpsToken,
  listDeletionRequests,
  type OpsDeletionRequest,
} from "@/lib/ops-api";

const STATUS_OPTIONS = [
  { value: "", label: "Queue (pending + processing)" },
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

function statusTone(status: string): "jade" | "green" | "amber" | undefined {
  if (status === "pending" || status === "processing") return "amber";
  if (status === "approved") return "green";
  if (status === "rejected") return "jade";
  return undefined;
}

export default function OpsDeletionRequestsPage() {
  const [status, setStatus] = useState("");
  const [orgId, setOrgId] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [items, setItems] = useState<OpsDeletionRequest[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    setHasToken(Boolean(getOpsToken()));
  }, []);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      if (!getOpsToken()) {
        setHasToken(false);
        throw new OpsApiError(401, "Ops token required — enter it on the Ops home page");
      }
      setHasToken(true);
      const res = await listDeletionRequests({
        status: status || undefined,
        organization_id: orgId.trim() || undefined,
        created_from: createdFrom ? new Date(createdFrom).toISOString() : undefined,
        created_to: createdTo ? new Date(createdTo).toISOString() : undefined,
      });
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setItems([]);
      setError(e instanceof OpsApiError ? e.detail : "Could not load deletion requests");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (getOpsToken()) {
      void load();
    }
    // Mount-only initial fetch when token already present
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-[var(--space-screenX)] py-10">
      <header>
        <Link
          href="/ops"
          className="text-[length:var(--fontSize-small)] font-semibold text-[color:var(--color-jade)]"
        >
          ← Ops home
        </Link>
        <h1
          className="mt-2 text-[length:var(--fontSize-title)] font-bold tracking-[-0.03em]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Deletion requests
        </h1>
        <p className="mt-2 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
          Review workflow only — approving a request does not hard-delete organization data.
        </p>
      </header>

      {!hasToken ? (
        <ErrorState
          message="Ops token required — enter it on the Ops home page"
          onRetry={() => {
            window.location.href = "/ops";
          }}
        />
      ) : null}

      <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4">
        <FieldLabel htmlFor="filter-status">Status</FieldLabel>
        <select
          id="filter-status"
          className="min-h-[var(--size-touch)] rounded-[var(--radius-input)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-3"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value || "queue"} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <FieldLabel htmlFor="filter-org">Organization ID</FieldLabel>
        <Input
          id="filter-org"
          value={orgId}
          onChange={(e) => setOrgId(e.target.value)}
          placeholder="Optional UUID"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="filter-from">Created from</FieldLabel>
            <Input
              id="filter-from"
              type="date"
              value={createdFrom}
              onChange={(e) => setCreatedFrom(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="filter-to">Created to</FieldLabel>
            <Input
              id="filter-to"
              type="date"
              value={createdTo}
              onChange={(e) => setCreatedTo(e.target.value)}
            />
          </div>
        </div>
        <button
          type="button"
          className="inline-flex min-h-[var(--size-touch)] items-center justify-center rounded-[var(--radius-button)] border border-[color:var(--color-ink)] bg-[color:var(--color-ink)] px-4 text-[length:var(--fontSize-small)] font-semibold text-[color:var(--color-paper)] disabled:opacity-50"
          onClick={() => {
            void load();
          }}
          disabled={loading}
        >
          {loading ? "Loading…" : "Apply filters"}
        </button>
      </section>

      {loading && items === null ? <LoadingBlock /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      {!loading && !error && items && items.length === 0 ? (
        <EmptyState
          title="No matching requests"
          description="Try different filters or check the ops token."
        />
      ) : null}

      {!loading && !error && items && items.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {items.map((row) => (
            <li
              key={row.id}
              className="shrink-0 rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[length:var(--fontSize-small)] font-semibold">
                  {row.organization_name ?? row.organization_id}
                </p>
                <Badge tone={statusTone(row.status)}>{row.status}</Badge>
              </div>
              <p className="mt-1 text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
                {row.created_at ? new Date(row.created_at).toLocaleString() : "—"}
                {row.assigned_to ? ` · Assigned: ${row.assigned_to}` : ""}
              </p>
              <Link
                href={`/ops/deletion-requests/${row.id}`}
                className="mt-3 inline-flex min-h-[var(--size-touch)] items-center text-[length:var(--fontSize-small)] font-semibold text-[color:var(--color-jade)]"
              >
                Review
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </main>
  );
}
