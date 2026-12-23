// UTC-day rotation of the victory-still fights (e2e-victory-still-rotate-1223). Pure (no Playwright import) so tests/repo can pin it.
// By default a quarter of the rotating fights run per UTC day (every fight within ROTATION_SLOTS days); the PINNED fights run every day;
// TTE_E2E_VICTORY_STILL_FULL=1 (weekly rest run, or any SHOT_DIR screenshot run) runs them all.
export const ROTATION_SLOTS = 4;
/** Regression pins that run every day: nykra KO still (red on the PC full lane 2026-12-18) and the hyalia 1280x720 results-fit (QA rerun 2). */
export const PINNED: readonly string[] = ['nykra-ko', 'hyalia-win'];
export const FULL_FLAG = 'TTE_E2E_VICTORY_STILL_FULL';

export const utcDay = (ms: number): number => Math.floor(ms / 86_400_000);

/** The fight ids to run on `day`: all when `full`, else the pinned ones plus the rotating ones whose index (among the non-pinned) matches the day slot. */
export function fightsFor(ids: readonly string[], day: number, full: boolean, pinned: readonly string[] = PINNED): string[] {
  if (full) return [...ids];
  const slot = ((day % ROTATION_SLOTS) + ROTATION_SLOTS) % ROTATION_SLOTS;
  const rotating = ids.filter((id) => !pinned.includes(id));
  return ids.filter((id) => pinned.includes(id) || rotating.indexOf(id) % ROTATION_SLOTS === slot);
}
