type Tone = "neutral" | "green" | "amber" | "red" | "jade";

const tones: Record<Tone, string> = {
  neutral: "bg-[color:var(--color-divider)] text-[color:var(--color-ink)]",
  green: "bg-[color:var(--color-tint-green)] text-[color:var(--color-on-tint-green)]",
  amber: "bg-[color:var(--color-tint-amber)] text-[color:var(--color-on-tint-amber)]",
  red: "bg-[color:var(--color-tint-red)] text-[color:var(--color-on-tint-red)]",
  jade: "bg-[color:var(--color-tint-green)] text-[color:var(--color-jade-dark)]",
};

export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: Tone;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-[var(--radius-tag)] px-2.5 py-1 text-[length:var(--fontSize-label)] font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}