import { stripAnsi } from './e2e-report';

/**
 * Pure detector for a vitest process that printed its summary but never exited (PC unit lane rc=124 after the full cap,
 * ideas/done/pc-gate-wallclock-cap-contention.md). A pass is claimed ONLY when the summary proves every file and test passed.
 */
export const HANG_REASON = 'vitest teardown hang';
export const HANG_IDLE_SEC_DEFAULT = 120;

export type HangVerdict =
  | { kind: 'running' }
  | { kind: 'teardown-hang-pass'; reason: typeof HANG_REASON }
  | { kind: 'fail' }
  | { kind: 'stalled-no-summary' };

/** Idle threshold from an env string: a plain positive integer, else the default. */
export function hangIdleSec(raw: string | undefined): number {
  return raw !== undefined && /^[1-9]\d*$/.test(raw) ? Number.parseInt(raw, 10) : HANG_IDLE_SEC_DEFAULT;
}

/** The summary lines of a finished vitest run: `passed` only when no failed/error line is present. */
export function vitestSummary(out: string): 'none' | 'passed' | 'failed' {
  const lines = stripAnsi(out).split('\n').map((l) => l.trim());
  const files = lines.filter((l) => /^Test Files\s/.test(l)).pop();
  if (!files) return 'none';
  const tests = lines.filter((l) => /^Tests\s/.test(l)).pop();
  const errors = lines.some((l) => /^Errors?\s+\d+/.test(l));
  if (/\bfailed\b/.test(files) || (tests !== undefined && /\bfailed\b/.test(tests)) || errors) return 'failed';
  return /\bpassed\b/.test(files) && tests !== undefined && /\bpassed\b/.test(tests) ? 'passed' : 'failed';
}

/** `idleSec` is the time since the stage last produced output while its process is still alive. */
export function vitestHangVerdict(out: string, idleSec: number, thresholdSec: number = HANG_IDLE_SEC_DEFAULT): HangVerdict {
  const s = vitestSummary(out);
  if (s === 'failed') return { kind: 'fail' };
  if (idleSec < thresholdSec) return { kind: 'running' };
  if (s === 'passed') return { kind: 'teardown-hang-pass', reason: HANG_REASON };
  return { kind: 'stalled-no-summary' };
}
