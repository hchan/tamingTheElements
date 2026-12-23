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

/** Submit time (epoch ms, UTC) encoded in a PC job id `raw-YYYYMMDD-HHMMSS-...`; undefined when the id has no such stamp. Pure. */
export function jobIdSubmittedAt(jobId: string): number | undefined {
  const m = /^raw-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})(?:-|$)/.exec(jobId);
  if (m === null) return undefined;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number) as [number, number, number, number, number, number];
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || s > 59) return undefined;
  return Date.UTC(y, mo - 1, d, h, mi, s);
}
