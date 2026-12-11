/** Exit code to typed Result (rearch slice 5, pure). Thin, total wrapper over resultFromExit: only the integer 0 is ok. */
import { resultFromExit, type Result } from './result';

/** Codes the router and gates document; every other nonzero code is a red, never ok. */
export const NOT_RUN_CODES = [9, 89, 94, 95, 96, 97, 130] as const;
export const INFRA_LOST_CODES = [3, 92, 93, 124, 255] as const;

/** Maps any exit status (including NaN, negatives, fractions, null from a killed child) to a Result; only exactly 0 is ok. */
export function exitToResult(code: number | null | undefined, ranOn?: string): Result {
  if (typeof code !== 'number' || !Number.isInteger(code)) return resultFromExit(1, ranOn);
  return resultFromExit(code, ranOn);
}
