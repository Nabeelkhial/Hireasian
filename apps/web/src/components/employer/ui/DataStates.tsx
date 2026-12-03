"use client";

import { BrandSpinner } from "./BrandSpinner";
import { Button } from "./Button";

export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <div
      className="flex min-h-[240px] flex-col items-center justify-center gap-4 rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-8"
      role="status"
      aria-live="polite"
    >
      <div className="relative flex h-16 w-16 items-center justify-center">
        <BrandSpinner size={64} />
        <span
          className="absolute h-9 w-9 rounded-[12px] bg-[color:var(--color-ink)]"
          aria-hidden
        />
        <span
          className="absolute h-2.5 w-2.5 rounded-full bg-[color:var(--color-jade-bright)]"
          style={{ top: "38%", left: "36%" }}
          aria-hidden
        />
      </div>
      <p
        className="text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]"
        style={{ fontFamily: "var(--font-body)" }}
      >
        {label}
      </p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-6 py-12 text-center">
      <h2
        className="text-[length:var(--fontSize-lead)] font-semibold text-[color:var(--color-ink)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {title}
      </h2>
      <p className="max-w-sm text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
        {description}
      </p>
      {action}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="flex flex-col items-center gap-4 rounded-[var(--radius-card)] border border-[color:var(--color-tint-red)] bg-[color:var(--color-surface)] px-6 py-10 text-center"
      role="alert"
    >
      <p className="text-[length:var(--fontSize-body)] text-[color:var(--color-on-tint-red)]">{message}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}