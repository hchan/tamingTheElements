/** Pure `pool:check --claim --wait` retry loop: on a launch-pacing refusal (exit 19) sleep until the printed retry time, then claim again. */
export const WAIT_CAP_MS = 600_000;
/** Heartbeat interval while waiting, so a 120 s tool timeout never swallows the output. */
export const HEARTBEAT_MS = 30_000;
export interface Verdict { code: number; busy?: string }

/** Milliseconds from a pacing message ("retry in N min"); undefined when there is none. N min is rounded up by pacingVerdict, so 0 min means retry after a short beat. */
export function retryDelayMs(busy: string | undefined, jitterMs = 0): number | undefined {
  const m = /retry in (\d+) min/.exec(busy ?? '');
  return m ? Math.max(1, Number(m[1])) * 60_000 + jitterMs : undefined;
}

/** Up to 10 s of random extra wait, so two waiters released by the same pacing window do not retry in lockstep. */
export const JITTER_MAX_MS = 10_000;
export const randomJitterMs = (): number => Math.floor(Math.random() * JITTER_MAX_MS);

/**
 * Runs `attempt` (the lock, pacing and claim write); while it answers `pacingCode` and the total wait is under `capMs`,
 * sleeps min(printed delay, remaining cap) through the injected synchronous `sleep(ms)` and tries again. At the cap the last refusal is returned (exit 19).
 */
export function claimWithWait(attempt: () => Verdict, sleep: (ms: number) => void, pacingCode: number, capMs: number = WAIT_CAP_MS, jitter: () => number = () => 0): Verdict & { waitedMs: number } {
  let waited = 0;
  for (;;) {
    const v = attempt();
    const d = v.code === pacingCode ? retryDelayMs(v.busy, jitter()) : undefined;
    if (d === undefined || waited >= capMs) return { ...v, waitedMs: waited };
    const step = Math.min(d, capMs - waited);
    sleep(step);
    waited += step;
  }
}
