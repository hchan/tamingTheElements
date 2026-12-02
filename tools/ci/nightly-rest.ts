/**
 * Weekly rest-tier e2e (Sunday 10:00 submit, 14:00 collect; nightly-install.ts WEEKLY_REST_JOB / WEEKLY_REST_COLLECT_JOB).
 * Its status lives in its own directory `<tte-gate>/rest/`, never in the nightly's nightly-status.json: the push decision, the
 * 05:00 diagnose slot, the fix loop and the watcher read only the nightly file, so a rest result cannot feed them (owner 2026-12-01).
 * Reds the rest run found that no known-red entry covers go to the red notices (coordinator view) and a RED line for the Monitor.
 */
import { basename, join } from 'node:path';
import type { Deps } from './nightly-e2e';
import type { NightlyStatus } from './nightly-status';

export const REST_SUBDIR = 'rest';

/** Deps for a rest-tier run: its own status dir, and no result watcher (the watcher collects the nightly's pending run and then pushes). */
export function restDeps(d: Deps): Deps {
  if (basename(d.statusDir) === REST_SUBDIR) return d; // already routed
  const { spawnDetached: _watcher, ...rest } = d;
  return { ...rest, statusDir: join(d.statusDir, REST_SUBDIR) };
}

const oneLine = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, 200);

/** Monitor line (grep RED|MISSED) for a collected rest run that is not green; undefined for pass, known-red-only and pending. */
export function restAlarmLine(at: Date, st: NightlyStatus): string | undefined {
  if (st.state === 'not-run') return `${at.toISOString()} nightly RED stage=rest not-run: ${oneLine(st.reason)}`;
  if (st.state === 'red' && st.unrecorded.length > 0) return `${at.toISOString()} nightly RED stage=rest ${String(st.unrecorded.length)} unrecorded red(s): ${oneLine(st.unrecorded.map((t) => t.title).join('; '))}`;
  return undefined;
}
