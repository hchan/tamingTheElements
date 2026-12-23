// DOM-free picker for tests/e2e/online-result.spec.ts: the three heavy, non-pinned cases take turns by UTC day, one per run.
// The core case (agreed result plus Play again) and the peer-gone case (listed in tools/ci/known-red.json) run every day.
// TTE_E2E_ONLINE_RESULT_FULL=1 runs every case (owner checks, release runs).

export const ROTATING_CASES = ['drop-binary', 'hidden', 'chat'] as const;
export type RotatingCase = (typeof ROTATING_CASES)[number];

const DAY_MS = 86_400_000;

/** The case that runs on the UTC day containing `nowMs`. */
export function caseOfDay(nowMs: number): RotatingCase {
  const n = ROTATING_CASES.length;
  const day = Math.floor(nowMs / DAY_MS);
  return ROTATING_CASES[((day % n) + n) % n] as RotatingCase;
}

/** True when `name` runs today: always with `full`, else only on its day. */
export function runsToday(name: RotatingCase, nowMs: number, full: boolean): boolean {
  return full || caseOfDay(nowMs) === name;
}
