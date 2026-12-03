"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageHeader } from "@/components/employer/PageHeader";
import { Badge } from "@/components/employer/ui/Badge";
import { Button } from "@/components/employer/ui/Button";
import { FieldLabel, Input } from "@/components/employer/ui/Input";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import { listJobs, searchTalent, type TalentResult, EmployerApiError } from "@/lib/employer-api";

export default function TalentPage() {
  const { orgId } = useEmployerSession();
  const [skills, setSkills] = useState("");
  const [seniority, setSeniority] = useState("");
  const [location, setLocation] = useState("");
  const [jobId, setJobId] = useState("");
  const [jobs, setJobs] = useState<{ id: string; title: string }[]>([]);
  const [results, setResults] = useState<TalentResult[]>([]);
  const [meta, setMeta] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    void listJobs(orgId).then((res) =>
      setJobs(res.data.map((j) => ({ id: j.id, title: j.title }))),
    );
  }, [orgId]);

  async function runSearch(e?: FormEvent) {
    e?.preventDefault();
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await searchTalent(
        {
          skills: skills || undefined,
          seniority: seniority || undefined,
          location: location || undefined,
          job_id: jobId || undefined,
          limit: 20,
        },
        orgId,
      );
      setResults(res.data);
      setMeta(res.meta);
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Talent"
        subtitle="Opt-in discovery only — contact details stay hidden until a relationship exists."
      />
      <form
        onSubmit={runSearch}
        className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4"
      >
        <FieldLabel htmlFor="skills">Skills (comma-separated)</FieldLabel>
        <Input id="skills" value={skills} onChange={(e) => setSkills(e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="seniority">Seniority</FieldLabel>
            <Input id="seniority" value={seniority} onChange={(e) => setSeniority(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="location">Location</FieldLabel>
            <Input id="location" value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
        </div>
        <FieldLabel htmlFor="job">Rank against job (optional)</FieldLabel>
        <select
          id="job"
          className="min-h-[var(--size-touch)] rounded-[var(--radius-input)] border border-[color:var(--color-line)] px-3"
          value={jobId}
          onChange={(e) => setJobId(e.target.value)}
        >
          <option value="">None</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </select>
        <Button type="submit" disabled={loading}>
          {loading ? "Searching…" : "Search talent"}
        </Button>
      </form>

      {error ? <ErrorState message={error} onRetry={() => void runSearch()} /> : null}
      {loading ? <LoadingBlock /> : null}

      {!loading && results.length === 0 && !error ? (
        <EmptyState
          title="No results yet"
          description="Run a search to see discoverable candidates. Empty results are normal when filters are strict or nobody has opted in."
          action={<Button onClick={() => void runSearch()}>Search again</Button>}
        />
      ) : null}

      <ul className="flex flex-col gap-3">
        {results.map((row) => (
          <li
            key={row.candidate_id}
            className="rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4"
          >
            <p className="font-mono text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
              Candidate {row.candidate_id.slice(0, 10)}…
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              {(row.skills ?? []).slice(0, 8).map((s) => (
                <Badge key={s} tone="jade">
                  {s}
                </Badge>
              ))}
            </div>
            <p className="mt-2 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
              {row.seniority ?? "Seniority n/a"} · {(row.preferred_cities ?? []).join(", ") || "Location n/a"}
            </p>
            {row.fit_score !== undefined ? (
              <p className="mt-1 text-[length:var(--fontSize-small)] font-semibold text-[color:var(--color-jade)]">
                Fit {row.fit_score} — advisory match, not probability of hire
              </p>
            ) : null}
          </li>
        ))}
      </ul>

      {meta ? (
        <p className="text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
          {meta.opt_in_only ? "Opt-in only." : ""} {meta.contact_hidden ? "Contact hidden." : ""}
        </p>
      ) : null}
    </>
  );
}