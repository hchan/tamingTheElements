/** Hold builder short e2e jobs while a full-lane job is queued or running on the PC (idea e2e-hold-builder-runs-during-full-1222). */
export type LaneRows = Record<string, { running?: object[]; queued?: unknown[] } | undefined>;
/** Coordinator override: set to 1 to submit a short run without waiting for a full run. */
export const HOLD_OVERRIDE_ENV = 'TTE_E2E_NO_HOLD_FOR_FULL';
/** Default cap on the hold, in seconds; past it the short job goes ahead. */
export const HOLD_MAX_SEC = 1200;

/** True when a short job must wait: the lane is short, the override is off, and cpu-full has a running or queued job. Never holds a full submit. */
export function holdForFull(lanes: LaneRows, lane: 'short' | 'full', override: boolean): boolean {
  if (lane !== 'short' || override) return false;
  const f = lanes['cpu-full'];
  return (f?.running?.length ?? 0) + (f?.queued?.length ?? 0) > 0;
}
export const holdOverridden = (env: Record<string, string | undefined>): boolean => env[HOLD_OVERRIDE_ENV] === '1';

/** Poll the lane status until no full job holds us or maxSec passes (one line while holding). A failed query does not hold. Returns seconds waited. */
export async function waitForFull(
  status: () => Promise<LaneRows>,
  say: (line: string) => void,
  sleep: (sec: number) => Promise<void>,
  o: { maxSec?: number; pollSec?: number; override?: boolean } = {},
): Promise<number> {
  const max = o.maxSec ?? HOLD_MAX_SEC;
  const poll = o.pollSec ?? 30;
  let waited = 0;
  for (;;) {
    const lanes = await status().catch((): LaneRows => ({}));
    if (!holdForFull(lanes, 'short', o.override ?? false)) return waited;
    if (waited >= max) {
      say(`holding for the full e2e run: gave up after ${String(waited)} s, submitting anyway`);
      return waited;
    }
    if (waited === 0) say(`holding short e2e: a full run is queued or running on the PC (override: ${HOLD_OVERRIDE_ENV}=1; max ${String(max)} s)`);
    const step = Math.min(poll, max - waited);
    await sleep(step);
    waited += step;
  }
}
