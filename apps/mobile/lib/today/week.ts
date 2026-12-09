/** Counts per day for the 7 days ending today (oldest first), from ISO timestamps. */
export function lastSevenDays(dates: (string | null | undefined)[], now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const iso of dates) {
    if (!iso) continue;
    const d = new Date(iso);
    const day = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - start.getTime()) / 86_400_000);
    if (day >= 0 && day < 7) counts[day] += 1;
  }
  const labels = counts.map((_, i) =>
    new Date(start.getFullYear(), start.getMonth(), start.getDate() + i).toLocaleDateString("en", { weekday: "narrow" }),
  );
  return { counts, labels, total: counts.reduce((a, b) => a + b, 0) };
}
