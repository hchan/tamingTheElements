// DOM-free picker for rotating a long per-hero / per-ability loop by UTC day (same idea as hero-portrait-shot.spec.ts's SLOT).
// Item i runs on the days where day % slots === i % slots, so every item runs at least once every `slots` days; `pinned` items
// (regression pins) and `full` runs (TTE_E2E_*_FULL=1 or a SHOT_DIR screenshot run) always run everything.

export const utcDay = (nowMs: number): number => Math.floor(nowMs / 86_400_000);

export interface DaySubsetOpts {
  readonly day: number;
  readonly slots: number;
  readonly full: boolean;
  /** Indices that run on every day. */
  readonly pinned?: readonly number[];
}

export function runsToday(index: number, o: DaySubsetOpts): boolean {
  if (o.full || (o.pinned ?? []).includes(index)) return true;
  return index % o.slots === ((o.day % o.slots) + o.slots) % o.slots;
}

export function pickDaySubset<T>(items: readonly T[], o: DaySubsetOpts): T[] {
  return items.filter((_, i) => runsToday(i, o));
}
