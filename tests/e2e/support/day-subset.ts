// UTC-day rotation for slow e2e specs (e2e-status-ring-rotate-1223, e2e-ability-fx-rotate-1223). DOM-free and Playwright-free so
// tests/repo can import it. Item i runs on the days where day % parts === i % parts, so every item runs once per `parts` days;
// pinned items (regression pins) and full runs (TTE_E2E_*_FULL=1 or a SHOT_DIR run) always run.

export const DAY_MS = 86_400_000;

/** The UTC day number of `nowMs` (days since 1970-01-01). */
export const utcDay = (nowMs: number): number => Math.floor(nowMs / DAY_MS);

/** True when case number `index` (0-based position in the spec's case list) runs on `day` with `parts` slots, or always when `full`. Over any `parts` consecutive days every index runs exactly once. */
export function runsOnDay(index: number, day: number, parts: number, full: boolean): boolean {
  return full || index % parts === ((day % parts) + parts) % parts;
}

export interface DaySubsetOpts {
  readonly day: number;
  readonly slots: number;
  readonly full: boolean;
  /** Indices that run on every day. */
  readonly pinned?: readonly number[];
}

export function runsToday(index: number, o: DaySubsetOpts): boolean {
  return (o.pinned ?? []).includes(index) || runsOnDay(index, o.day, o.slots, o.full);
}

export function pickDaySubset<T>(items: readonly T[], o: DaySubsetOpts): T[] {
  return items.filter((_, i) => runsToday(i, o));
}

/** True when the full set is asked for: TTE_E2E_RESPONSIVE_FULL=1 or a SHOT_DIR run (e2e-responsive-rotate-1223). */
export function responsiveFull(env: Readonly<Record<string, string | undefined>>): boolean {
  return env['TTE_E2E_RESPONSIVE_FULL'] === '1' || (env['SHOT_DIR'] ?? '') !== '';
}
