/** DOM-free UTC-day rotation for e2e case lists (tests/repo/day-subset.test.ts pins it). */
export const MS_PER_DAY = 86_400_000;

/** Whole UTC days since the epoch. */
export function utcDay(nowMs: number): number {
  return Math.floor(nowMs / MS_PER_DAY);
}

/**
 * The items to run today: every `pinned` item always, the rest split into groups of `perDay` in list order, one group per
 * UTC day, so the rest is covered within ceil(rest / perDay) days. `full` returns the whole list.
 */
export function pickDaySubset<T>(
  items: readonly T[],
  opts: { nowMs: number; perDay: number; full?: boolean; pinned?: (item: T) => boolean },
): T[] {
  if (opts.full === true) return [...items];
  const isPinned = opts.pinned ?? (() => false);
  const rest = items.filter((i) => !isPinned(i));
  const groups = Math.max(1, Math.ceil(rest.length / Math.max(1, opts.perDay)));
  const g = utcDay(opts.nowMs) % groups;
  const today = new Set(rest.slice(g * opts.perDay, (g + 1) * opts.perDay));
  return items.filter((i) => isPinned(i) || today.has(i));
}

/** True when the full set is asked for: TTE_E2E_RESPONSIVE_FULL=1 or a SHOT_DIR run. */
export function responsiveFull(env: Readonly<Record<string, string | undefined>>): boolean {
  return env['TTE_E2E_RESPONSIVE_FULL'] === '1' || (env['SHOT_DIR'] ?? '') !== '';
}
