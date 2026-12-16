/** Exit code to typed Result (rearch slice 5, pure). Thin, total wrapper over resultFromExit: only the integer 0 is ok. */
import { TEARDOWN_HANG_EXIT, VITEST_TEARDOWN_HANG } from './e2e-result';
import { resultFromExit, type Result } from './result';

export { TEARDOWN_HANG_EXIT, VITEST_TEARDOWN_HANG };

/** Codes the router and gates document; every other nonzero code is a red, never ok. */
export const NOT_RUN_CODES = [9, 89, 94, 95, 96, 97, 130] as const;
/** Not proof and not a red: the watchdog killed a hung vitest teardown (named VITEST_TEARDOWN_HANG, verdict not-run). */
export const TEARDOWN_HANG_CODES = [TEARDOWN_HANG_EXIT] as const;
export const INFRA_LOST_CODES = [3, 92, 93, 124, 255] as const;

/** Maps any exit status (including NaN, negatives, fractions, null from a killed child) to a Result; only exactly 0 is ok. */
export function exitToResult(code: number | null | undefined, ranOn?: string): Result {
  if (typeof code !== 'number' || !Number.isInteger(code)) return resultFromExit(1, ranOn);
  return resultFromExit(code, ranOn);
}
