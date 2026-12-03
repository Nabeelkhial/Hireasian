export function EmployerLogo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="15" fill="var(--color-ink)" />
      <rect x="17" y="30" width="9" height="20" rx="4.5" fill="var(--color-paper)" />
      <rect x="38" y="14" width="9" height="36" rx="4.5" fill="var(--color-paper)" />
      <rect x="21" y="33" width="22" height="8" rx="4" fill="var(--color-paper)" />
      <circle cx="21.5" cy="21" r="5" fill="var(--color-jade-bright)" />
    </svg>
  );
}