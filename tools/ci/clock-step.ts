/** Wall-clock step detection for gate stages (idea pc-wallclock-step-detect). Pure; no clock reads. */

/** A wall-clock delta that differs from the monotonic delta by more than this is reported as a step. */
export const CLOCK_STEP_THRESHOLD_MS = 2000;

/**
 * `clock stepped back|forward N s during <stage>` when the Date.now() delta and the performance.now() delta of one stage
 * differ by more than 2 s (WSL time sync stepped the PC clock back about 7 s during raw-20261202-025801-unit-eba5ee); else null.
 */
export function clockStepLine(wallMs: number, monoMs: number, stage: string): string | null {
  const diff = wallMs - monoMs;
  if (Math.abs(diff) <= CLOCK_STEP_THRESHOLD_MS) return null;
  return `clock stepped ${diff < 0 ? 'back' : 'forward'} ${String(Math.round(Math.abs(diff) / 1000))} s during ${stage}`;
}

/** The `clock stepped ...` lines of a gate job log (de-duplicated, in order). */
export function clockStepLines(log: string): string[] {
  const seen = new Set<string>();
  for (const l of log.split('\n')) {
    const m = /clock stepped (?:back|forward) \d+ s during \S+/.exec(l);
    if (m) seen.add(m[0]);
  }
  return [...seen];
}
