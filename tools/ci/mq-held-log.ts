/** Held-row log dedupe for the merge-queue runner: a row kept by rc 6 (lock), 13 (PC freeze) or 17 (dirty main) logs once per (row, rc) change, plus a `mq: held N rows (...) since <time>` heartbeat at most every 30 min, instead of a pair of lines every pass. */
import { endLine } from './mq-row-timings';

export const HELD_HEARTBEAT_MS = 30 * 60_000;
const REASON: Record<number, string> = { 6: 'merge lock rc=6', 13: 'freeze rc=13', 17: 'dirty main rc=17' };

export interface HeldLog {
  /** True while `branch` is already logged as held: its start line is suppressed. */
  quiet(branch: string): boolean;
  /** Lines to print for a pass that kept the row (`queued` = rows in the queue now). */
  held(branch: string, rc: number, nowMs: number, startMs: number, queued: number): string[];
  /** A pass that did something else ends the held state of the branch. */
  clear(branch: string): void;
}

export function createHeldLog(): HeldLog {
  const state = new Map<string, { rc: number; since: number }>();
  let beat = 0;
  return {
    quiet: (branch) => state.has(branch),
    held(branch, rc, nowMs, startMs, queued) {
      const cur = state.get(branch);
      const why = REASON[rc] ?? `rc=${String(rc)}`;
      if (cur?.rc !== rc) {
        state.set(branch, { rc, since: nowMs });
        beat = nowMs;
        return [`mq: ${branch} held (${why})`, endLine(branch, nowMs, startMs, rc)];
      }
      if (nowMs - beat < HELD_HEARTBEAT_MS) return [];
      beat = nowMs;
      const since = Math.min(...[...state.values()].map((s) => s.since));
      return [`mq: held ${String(queued)} rows (${why}) since ${new Date(since).toISOString()}`];
    },
    clear: (branch) => void state.delete(branch),
  };
}
