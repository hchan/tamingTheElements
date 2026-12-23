// Which arcade stage-floor case runs today (e2e-stage-floors-rotate-1223). Pure (no Playwright, no DOM) so tests/repo pins it.
// One case per UTC day by default (every case within `count` days); TTE_E2E_STAGE_FLOORS_FULL=1 runs them all.
const DAY_MS = 86_400_000;

/** Slot index for a UTC day: the day number modulo the case count. */
export function stageFloorSlot(nowMs: number, count: number): number {
  return Math.floor(nowMs / DAY_MS) % count;
}

/** True when case `index` (of `count`) runs: always under FULL, else only on its day's slot. */
export function stageFloorRuns(index: number, count: number, nowMs: number, full: boolean, slotOverride?: number): boolean {
  return full || index === (slotOverride ?? stageFloorSlot(nowMs, count));
}

/** The env-driven answer for the spec files (TTE_E2E_STAGE_FLOORS_FULL=1 all, TTE_E2E_STAGE_FLOORS_SLOT=n pins a slot). */
export function stageFloorRunsNow(index: number, count: number): boolean {
  const slot = process.env['TTE_E2E_STAGE_FLOORS_SLOT'];
  return stageFloorRuns(index, count, Date.now(), process.env['TTE_E2E_STAGE_FLOORS_FULL'] === '1', slot === undefined ? undefined : Number(slot));
}
