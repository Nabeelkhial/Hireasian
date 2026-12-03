"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CandidateReviewDrawer } from "@/components/employer/CandidateReviewDrawer";
import { PageHeader } from "@/components/employer/PageHeader";
import { Button } from "@/components/employer/ui/Button";
import { Badge } from "@/components/employer/ui/Badge";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import { MatchPill } from "@/components/ui/MatchPill";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import { ATS_STAGES, stageLabel } from "@/lib/employer-labels";
import {
  getJobById,
  listApplicants,
  updateAtsStage,
  type AtsApplication,
  EmployerApiError,
} from "@/lib/employer-api";

function fitScore(app: AtsApplication): number | null {
  const n = app.fit_snapshot?.overall_score;
  return typeof n === "number" ? n : null;
}

function displayName(app: AtsApplication): string {
  if (app.candidate?.first || app.candidate?.last) {
    return `${app.candidate.first ?? ""} ${app.candidate.last ?? ""}`.trim();
  }
  return `Candidate ${app.candidate_id.slice(0, 8)}`;
}

export default function JobPipelinePage() {
  const { jobId } = useParams<{ jobId: string }>();
  const { orgId } = useEmployerSession();
  const [jobTitle, setJobTitle] = useState("");
  const [apps, setApps] = useState<AtsApplication[]>([]);
  const [view, setView] = useState<"kanban" | "table">("kanban");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  async function load() {
    if (!orgId || !jobId) return;
    setLoading(true);
    try {
      const job = await getJobById(jobId, orgId);
      setJobTitle(job?.title ?? "Job");
      const { data } = await listApplicants(jobId, orgId);
      setApps(data);
    } catch (e) {
      setError(e instanceof EmployerApiError ? e.detail : "Failed to load pipeline");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [orgId, jobId]);

  const byStage = useMemo(() => {
    const map: Record<string, AtsApplication[]> = {};
    for (const stage of ATS_STAGES) map[stage] = [];
    for (const app of apps) {
      const key = ATS_STAGES.includes(app.stage as (typeof ATS_STAGES)[number])
        ? app.stage
        : "applied";
      map[key].push(app);
    }
    return map;
  }, [apps]);

  const selected = useMemo(
    () => apps.find((a) => a.id === selectedId) ?? null,
    [apps, selectedId],
  );

  async function move(appId: string, stage: string) {
    if (!orgId) return;
    try {
      await updateAtsStage(appId, stage, undefined, orgId);
      await load();
    } catch (e) {
      setError(e instanceof EmployerApiError ? e.detail : "Could not update stage");
    }
  }

  if (loading) return <LoadingBlock />;
  if (error && apps.length === 0) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <>
      <PageHeader
        title="Pipeline"
        subtitle={jobTitle}
        action={
          <div className="flex gap-2">
            <Button
              variant={view === "kanban" ? "primary" : "secondary"}
              onClick={() => setView("kanban")}
              aria-pressed={view === "kanban"}
            >
              Board
            </Button>
            <Button
              variant={view === "table" ? "primary" : "secondary"}
              onClick={() => setView("table")}
              aria-pressed={view === "table"}
            >
              Table
            </Button>
            <Link href={`/employer/jobs/${jobId}`}>
              <Button variant="ghost">Job</Button>
            </Link>
          </div>
        }
      />

      {error ? (
        <p className="mb-3 text-[length:var(--fontSize-small)] text-[color:var(--color-danger)]" role="alert">
          {error}
        </p>
      ) : null}

      {apps.length === 0 ? (
        <EmptyState
          title="No applicants yet"
          description="When candidates apply to this published job, they appear here. Ranking uses fit snapshots — never a hire chance."
        />
      ) : view === "kanban" ? (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {ATS_STAGES.map((stage) => (
            <div
              key={stage}
              className="w-72 shrink-0 rounded-[var(--radius-card)] border border-transparent bg-[color:var(--color-paper)]/60 p-2"
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/ats-id") || draggingId;
                if (id) void move(id, stage);
                setDraggingId(null);
              }}
            >
              <p className="mb-2 px-1 text-[length:var(--fontSize-label)] font-semibold uppercase tracking-wide text-[color:var(--color-muted)]">
                {stageLabel(stage)} ({byStage[stage]?.length ?? 0})
              </p>
              <ul className="flex min-h-[120px] flex-col gap-2">
                {byStage[stage]?.map((app) => {
                  const score = fitScore(app);
                  const skills = (app.candidate_summary?.skills || []).slice(0, 3);
                  return (
                    <li
                      key={app.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggingId(app.id);
                        e.dataTransfer.setData("text/ats-id", app.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => setDraggingId(null)}
                      className={`cursor-grab rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-3 shadow-[var(--shadow-lift)] transition hover:-translate-y-0.5 active:cursor-grabbing ${
                        draggingId === app.id ? "opacity-60" : ""
                      }`}
                    >
                      <button
                        type="button"
                        className="w-full text-left"
                        onClick={() => setSelectedId(app.id)}
                      >
                        <p
                          className="text-[length:var(--fontSize-small)] font-semibold text-[color:var(--color-ink)]"
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {displayName(app)}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {score != null ? <MatchPill score={score} label="Fit" /> : (
                            <span className="text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
                              Fit n/a
                            </span>
                          )}
                        </div>
                        {skills.length > 0 ? (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {skills.map((s) => (
                              <span
                                key={s}
                                className="rounded-[var(--radius-tag)] bg-[color:var(--color-paper)] px-2 py-0.5 text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </button>
                      <div className="mt-2 flex flex-wrap gap-1">
                        <Button variant="ghost" onClick={() => setSelectedId(app.id)}>
                          Quick view
                        </Button>
                        <select
                          className="min-h-9 rounded-[var(--radius-button)] border border-[color:var(--color-line)] px-2 text-[length:var(--fontSize-label)]"
                          value={app.stage}
                          onChange={(e) => void move(app.id, e.target.value)}
                          aria-label={`Move ${displayName(app)} to stage`}
                        >
                          {ATS_STAGES.map((s) => (
                            <option key={s} value={s}>
                              {stageLabel(s)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)]">
          <table className="w-full min-w-[640px] text-left text-[length:var(--fontSize-small)]">
            <thead>
              <tr className="border-b border-[color:var(--color-divider)] text-[length:var(--fontSize-label)] uppercase text-[color:var(--color-muted)]">
                <th className="p-3">Candidate</th>
                <th className="p-3">Stage</th>
                <th className="p-3">Fit</th>
                <th className="p-3">Competencies</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {apps.map((app) => {
                const score = fitScore(app);
                const skills = (app.candidate_summary?.skills || []).slice(0, 3);
                return (
                  <tr key={app.id} className="border-b border-[color:var(--color-divider)] last:border-0">
                    <td className="p-3 font-semibold">{displayName(app)}</td>
                    <td className="p-3">
                      <Badge>{stageLabel(app.stage)}</Badge>
                    </td>
                    <td className="p-3">
                      {score != null ? <MatchPill score={score} label="Fit" /> : "—"}
                    </td>
                    <td className="p-3 text-[color:var(--color-muted)]">
                      {skills.length ? skills.join(" · ") : "—"}
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        className="font-semibold text-[color:var(--color-jade)]"
                        onClick={() => setSelectedId(app.id)}
                      >
                        Quick view
                      </button>
                      {" · "}
                      <Link
                        href={`/employer/ats/${app.id}`}
                        className="font-semibold text-[color:var(--color-jade)]"
                      >
                        Full review
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <CandidateReviewDrawer
        app={selected}
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        onMove={(id, stage) => void move(id, stage)}
        stages={ATS_STAGES}
      />
    </>
  );
}
