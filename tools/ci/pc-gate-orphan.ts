/** Decides whether a builder's PC job is orphaned: its Mac-side waiter is gone. Pure (pid-alive check injected). Never touches the PC job. */

/** A pid-less job still `unknown` after this many minutes is treated as orphaned. */
export const ORPHAN_AGE_MIN = 180;

/** 'waiter' when the recorded waiter pid is dead; 'age' when no pid is recorded, the state is unknown and the job is at least ORPHAN_AGE_MIN old; else null. */
export function orphanReason(
  row: { waiterPid?: number },
  state: string,
  ageMin: number,
  pidAlive: (pid: number) => boolean,
): 'waiter' | 'age' | null {
  if (row.waiterPid !== undefined) return pidAlive(row.waiterPid) ? null : 'waiter';
  return state === 'unknown' && ageMin >= ORPHAN_AGE_MIN ? 'age' : null;
}
