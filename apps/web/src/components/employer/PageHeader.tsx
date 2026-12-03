export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex shrink-0 flex-wrap items-start justify-between gap-4">
      <div>
        <h1
          className="text-[length:var(--fontSize-title)] font-bold tracking-[-0.03em] text-[color:var(--color-ink)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action}
    </header>
  );
}