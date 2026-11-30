/** Pure `pool:check --claim --wait` retry loop: on a launch-pacing refusal (exit 19) sleep until the printed retry time, then claim again. */
export const WAIT_CAP_MS = 6 * 60_000;
export interface Verdict { code: number; busy?: string }

/** Milliseconds from a pacing message ("retry in N min"); undefined when there is none. N min is rounded up by pacingVerdict, so 0 min means retry after a short beat. */
export function retryDelayMs(busy: string | undefined): number | undefined {
  const m = /retry in (\d+) min/.exec(busy ?? '');
  return m ? Math.max(1, Number(m[1])) * 60_000 : undefined;
}

/**
 * Runs `attempt` (the lock, pacing and claim write); while it answers `pacingCode` and the total wait stays within `capMs`,
 * calls the injected synchronous `sleep(ms)` and tries again. A delay that would pass the cap returns the last refusal unslept.
 */
export function claimWithWait(attempt: () => Verdict, sleep: (ms: number) => void, pacingCode: number, capMs: number = WAIT_CAP_MS): Verdict & { waitedMs: number } {
  let waited = 0;
  for (;;) {
    const v = attempt();
    const d = v.code === pacingCode ? retryDelayMs(v.busy) : undefined;
    if (d === undefined || waited + d > capMs) return { ...v, waitedMs: waited };
    sleep(d);
    waited += d;
  }
}
