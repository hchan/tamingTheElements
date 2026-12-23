// DOM-free picker for tests/e2e/headless-fixed-tick-shots.spec.ts: which shot cases run today.
// Pinned cases (cited in docs/QA-REGRESSIONS.md or tools/ci/known-red.json) run every day; the rest rotate by UTC day so each
// runs at least once every ROTATE_DAYS days. TTE_E2E_HEADLESS_TICK_FULL=1 or a SHOT_DIR run executes every case.
export const ROTATE_DAYS = 3;

export interface TickCase {
  readonly name: string;
  readonly pinned?: boolean;
}

export function utcDayNumber(now: Date): number {
  return Math.floor(now.getTime() / 86_400_000);
}

export function wantsAll(env: Readonly<Record<string, string | undefined>>): boolean {
  return env['TTE_E2E_HEADLESS_TICK_FULL'] === '1' || (env['SHOT_DIR'] ?? '') !== '';
}

/** Names of the cases to run: all when `all`, else the pinned ones plus the slot `day % ROTATE_DAYS`. */
export function pickCases(cases: readonly TickCase[], day: number, all: boolean): string[] {
  const slot = ((day % ROTATE_DAYS) + ROTATE_DAYS) % ROTATE_DAYS;
  return cases.filter((c, i) => all || c.pinned === true || i % ROTATE_DAYS === slot).map((c) => c.name);
}
