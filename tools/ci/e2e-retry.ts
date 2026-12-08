/**
 * Bounded retry of a routed e2e run when it ends with exit 89 (no runner free). The same router runs again, so the PC-first
 * decision is remade each time; this never selects a machine. Env: TTE_E2E_RETRY_89 (attempts after the first, default 3,
 * 0 disables), TTE_E2E_RETRY_89_WAIT_SEC (pause between attempts, default 120). Each attempt prints its own `e2e ran on:` line.
 */
export const EXIT_NO_RUNNER = 89;

export interface RetryOpts {
  /** Extra attempts after the first. */
  retries: number;
  waitSec: number;
  sleep: (sec: number) => Promise<void>;
  log: (line: string) => void;
}

export function retryOpts(env: Record<string, string | undefined>, sleep: RetryOpts['sleep'], log: RetryOpts['log']): RetryOpts {
  const n = (v: string | undefined, d: number): number => {
    const x = Number(v);
    return v !== undefined && v !== '' && Number.isFinite(x) && x >= 0 ? Math.floor(x) : d;
  };
  return { retries: n(env['TTE_E2E_RETRY_89'], 3), waitSec: n(env['TTE_E2E_RETRY_89_WAIT_SEC'], 120), sleep, log };
}

/** Runs `attempt` until it returns something other than 89 or the cap is spent; returns the last exit code. */
export async function retryOn89(attempt: () => Promise<number>, o: RetryOpts): Promise<number> {
  let code = await attempt();
  for (let i = 1; code === EXIT_NO_RUNNER && i <= o.retries; i++) {
    o.log(`e2e exit 89 (no runner free): retry ${String(i)}/${String(o.retries)} in ${String(o.waitSec)}s (same router, no machine override)`);
    await o.sleep(o.waitSec);
    code = await attempt();
  }
  return code;
}
