"use client";

import Link from "next/link";
import { useEffect } from "react";
import { MatchPill } from "@/components/ui/MatchPill";
import { Button } from "@/components/employer/ui/Button";
import { Badge } from "@/components/employer/ui/Badge";
import { stageLabel } from "@/lib/employer-labels";
import type { AtsApplication } from "@/lib/employer-api";

type Props = {
  app: AtsApplication | null;
  open: boolean;
  onClose: () => void;
  onMove: (appId: string, stage: string) => void;
  stages: readonly string[];
};

function fitScore(app: AtsApplication): number | null {
  const n = app.fit_snapshot?.overall_score;
  return typeof n === "number" ? n : null;
}

/** Slide-over review — keeps pipeline scroll position (Ashby/Linear pattern). */
export function CandidateReviewDrawer({
  app,
  open,
  onClose,
  onMove,
  stages,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !app) return null;

  const score = fitScore(app);
  const skills = (app.candidate_summary?.skills || []).slice(0, 6);
  const name = app.candidate
    ? `${app.candidate.first} ${app.candidate.last}`.trim()
    : `Candidate ${app.candidate_id.slice(0, 8)}`;

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="presentation">
      <button
        type="button"
        className="absolute inset-0 bg-[color:var(--color-ink)]/40 transition-opacity"
        aria-label="Close candidate drawer"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="candidate-drawer-title"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[color:var(--color-line)] bg-[color:var(--color-surface)] shadow-[var(--shadow-lift)] transition motion-safe:translate-x-0"
        style={{ animation: "none" }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[color:var(--color-divider)] p-5">
          <div>
            <p
              id="candidate-drawer-title"
              className="text-[length:var(--fontSize-lead)] font-semibold text-[color:var(--color-ink)]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {name}
            </p>
            <p className="mt-1 text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
              Fit is skill/role overlap — not a chance of getting hired.
            </p>
          </div>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{stageLabel(app.stage)}</Badge>
            {score != null ? <MatchPill score={score} label="Fit" /> : null}
          </div>

          {app.candidate_summary?.seniority ? (
            <p className="mt-4 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
              Seniority signal: {app.candidate_summary.seniority}
            </p>
          ) : null}

          {skills.length > 0 ? (
            <div className="mt-4">
              <p className="text-[length:var(--fontSize-label)] font-semibold uppercase tracking-wide text-[color:var(--color-muted)]">
                Top competencies
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {skills.map((s) => (
                  <span
                    key={s}
                    className="rounded-[var(--radius-tag)] border border-[color:var(--color-line)] bg-[color:var(--color-paper)] px-2.5 py-1 text-[length:var(--fontSize-label)] text-[color:var(--color-ink)]"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
              No skill summary on this application yet.
            </p>
          )}

          <label className="mt-6 block text-[length:var(--fontSize-label)] font-semibold text-[color:var(--color-muted)]">
            Move stage
            <select
              className="mt-2 min-h-11 w-full rounded-[var(--radius-button)] border border-[color:var(--color-line)] bg-[color:var(--color-paper)] px-3 text-[length:var(--fontSize-body)]"
              value={app.stage}
              onChange={(e) => onMove(app.id, e.target.value)}
            >
              {stages.map((s) => (
                <option key={s} value={s}>
                  {stageLabel(s)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="border-t border-[color:var(--color-divider)] p-5">
          <Link href={`/employer/ats/${app.id}`}>
            <Button className="w-full">Open full review</Button>
          </Link>
        </div>
      </aside>
    </div>
  );
}
