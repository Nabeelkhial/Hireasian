/** Pure helpers behind CountUp / DragList / Saved ordering. */

/** Ease-out-cubic value between from→to at progress t∈[0,1], rounded for display. */
export function countStep(from: number, to: number, t: number): number {
  const p = Math.max(0, Math.min(1, t));
  return Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
}

/** Move one item; indices clamp into range. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = list.slice();
  const [item] = next.splice(from, 1);
  if (item === undefined) return next;
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item);
  return next;
}

/**
 * Apply a saved id order. Ids the order doesn't know yet (new saves) go first,
 * in their incoming order; known ids follow the stored order.
 */
export function applyOrder<T extends { id: string }>(items: readonly T[], order: readonly string[]): T[] {
  const rank = new Map(order.map((id, i) => [id, i]));
  const fresh = items.filter((j) => !rank.has(j.id));
  const known = items.filter((j) => rank.has(j.id)).sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
  return [...fresh, ...known];
}

/**
 * A section was reordered: keep the section's slots in the full order and refill
 * them with the section's new sequence. Other ids don't move.
 */
export function reorderWithin(all: readonly string[], sectionNext: readonly string[]): string[] {
  const inSection = new Set(sectionNext);
  let k = 0;
  return all.map((id) => (inSection.has(id) ? sectionNext[k++] : id));
}
