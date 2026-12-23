/**
 * Soft deadline of a PC e2e run (idea weekly-rest-tier-exceeds-7h-cap-1223). The 2026-12-20 weekly rest run hit the timeout(1) cap (hardSec 7 h),
 * was killed, and wrote no results.json, so the whole week counted as not-run. Playwright's globalTimeout (config: TTE_E2E_GLOBAL_TIMEOUT_SEC)
 * is set SOFT_DEADLINE_MARGIN_SEC below the cap: at the deadline Playwright stops and the reporters still write, and the collect records a partial run.
 */
/** Wall-clock cap (timeout(1)) of the PC full lane; tools/ci/pc-job.ts LANES.full.hardSec reads it. */
export const FULL_LANE_HARD_SEC = 7 * 3600;
export const SOFT_DEADLINE_MARGIN_SEC = 30 * 60;

/** Playwright globalTimeout seconds for a lane: hardSec minus the margin; undefined for lanes without a soft deadline (short, unit). */
export function softDeadlineSec(laneName: string, hardSec: number): number | undefined {
  return laneName === 'full' ? Math.max(60, hardSec - SOFT_DEADLINE_MARGIN_SEC) : undefined;
}

/** True when a Playwright run of `durationMs` stopped at the soft deadline of the full lane (within 2 min of it), or reports interrupted tests. */
export function hitSoftDeadline(durationMs: number | undefined, interrupted = 0, hardSec: number = FULL_LANE_HARD_SEC): boolean {
  if (interrupted > 0) return true;
  const soft = softDeadlineSec('full', hardSec);
  return durationMs !== undefined && soft !== undefined && durationMs >= (soft - 120) * 1000;
}
