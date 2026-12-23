// UTC-day rotation of the arcade-charge secondary cases (e2e-arcade-charge-rotate-1223). Pure (no Playwright import) so tests/repo can pin it.
// The main CHARGE! test runs every day; one of the ROTATING cases runs per UTC day, so each runs at least every ROTATING.length days.
// TTE_E2E_ARCADE_CHARGE_FULL=1 (weekly rest run, or any SHOT_DIR screenshot run) runs them all.
export const ROTATING: readonly string[] = ['reduced-motion', 'touch-button', 'no-op-reason'];
export const FULL_FLAG = 'TTE_E2E_ARCADE_CHARGE_FULL';

export const utcDay = (ms: number): number => Math.floor(ms / 86_400_000);

/** The rotating case to run on `day`. */
export function pickFor(day: number): string {
  const n = ROTATING.length;
  return ROTATING[((day % n) + n) % n] as string;
}

/** True when the rotating case `id` runs on `day` (always when `full`). */
export const runsOn = (id: string, day: number, full: boolean): boolean => full || pickFor(day) === id;
