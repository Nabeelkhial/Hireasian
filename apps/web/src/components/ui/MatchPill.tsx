type Props = {
  score: number;
  label?: string;
};

/** Fit signal — never “chance of getting hired”. */
export function MatchPill({ score, label = "Match" }: Props) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const strong = clamped >= 90;
  return (
    <span
      className="inline-flex min-h-[28px] items-center gap-1 rounded-[var(--radius-tag)] px-2.5 py-1 text-[length:var(--fontSize-label)] font-medium"
      style={{
        background: strong
          ? "var(--color-tint-green)"
          : "var(--color-tint-amber)",
        color: strong
          ? "var(--color-on-tint-green)"
          : "var(--color-on-tint-amber)",
      }}
      aria-label={`${clamped} percent ${label}`}
    >
      <span
        className="tabular-nums text-[length:var(--fontSize-small)] font-semibold"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {clamped}%
      </span>
      <span>{label}</span>
    </span>
  );
}
