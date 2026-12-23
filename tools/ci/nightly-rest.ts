/**
 * Weekly rest-tier e2e (Sunday 10:00 submit, 14:00 collect; nightly-install.ts WEEKLY_REST_JOB / WEEKLY_REST_COLLECT_JOB).
 * Its status lives in its own directory `<tte-gate>/rest/`, never in the nightly's nightly-status.json: the push decision, the
 * 05:00 diagnose slot, the fix loop and the watcher read only the nightly file, so a rest result cannot feed them (owner 2026-12-01).
 * Reds the rest run found that no known-red entry covers go to the red notices (coordinator view) and a RED line for the Monitor.
 */
import { basename, join } from 'node:path';
import type { Deps } from './nightly-e2e';
import type { NightlyStatus } from './nightly-status';
import { shiftLocal } from './pc-gate-logic';

export { restShard } from './nightly-rest-shard';
export const REST_SUBDIR = 'rest';

/** Deps for a rest-tier run: its own status dir, and no result watcher (the watcher collects the nightly's pending run and then pushes). */
export function restDeps(d: Deps): Deps {
  if (basename(d.statusDir) === REST_SUBDIR) return d; // already routed
  const { spawnDetached: _watcher, ...rest } = d;
  return { ...rest, statusDir: join(d.statusDir, REST_SUBDIR) };
}

const oneLine = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, 200);

/** Monitor line (grep RED|MISSED) for a collected rest run that is not green; undefined for pass, known-red-only and pending; a partial run (soft deadline hit) always alarms. */
export function restAlarmLine(at: Date, st: NightlyStatus): string | undefined {
  if (st.state === 'not-run') return `${at.toISOString()} nightly RED stage=rest not-run: ${oneLine(st.reason)}`;
  if (st.partial) return `${at.toISOString()} nightly RED stage=rest partial: ${oneLine(st.reason)}${st.unrecorded.length > 0 ? `; ${String(st.unrecorded.length)} unrecorded red(s)` : ''}`; // not whole: ran to the soft deadline only
  if (st.state === 'red' && st.unrecorded.length > 0) return `${at.toISOString()} nightly RED stage=rest ${String(st.unrecorded.length)} unrecorded red(s): ${oneLine(st.unrecorded.map((t) => t.title).join('; '))}`;
  return undefined;
}

export interface RestRetryInput {
  /** The rest status (state, reason, finishedAt), or undefined. */
  readonly status: { readonly state: string; readonly reason: string; readonly finishedAt: string } | undefined;
  readonly now: Date;
  /** OS-minus-Node local shift in minutes (default 0). */
  readonly localOffsetMin?: number;
}
export interface RestRetryDecision { readonly action: 'retry' | 'skip' | 'stop'; readonly line: string }

/**
 * Sunday retry of the weekly rest submit (idea weekly-rest-run-missed-2026-12-12: one red tip at the 10:00 precheck cost the whole week).
 * Retries only when the rest status is `not-run` with a failed precheck recorded on the same local day; any other state (pending, pass,
 * red, a lost job) means a real submit happened and is left alone. Pure: no git, no clock reads. The retry runs once because the job is one launchd slot.
 */
export function decideRestRetry(i: RestRetryInput): RestRetryDecision {
  const s = i.status;
  if (!s) return { action: 'skip', line: 'rest retry: no rest status, skip' };
  if (s.state !== 'not-run' || !s.reason.startsWith('precheck failed')) return { action: 'skip', line: `rest retry: already submitted (${s.state}), skip` };
  const fin = Date.parse(s.finishedAt);
  const day = (t: Date): string => shiftLocal(t, i.localOffsetMin ?? 0).toDateString();
  if (!Number.isFinite(fin) || day(new Date(fin)) !== day(i.now)) return { action: 'stop', line: 'rest retry: failed record is from another day, stop' };
  return { action: 'retry', line: 'rest retry: this week\'s precheck failed, resubmitting' };
}
