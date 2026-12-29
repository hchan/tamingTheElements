/**
 * Pure helper for `mq-add.ts --wait`: scans the serial runner's log (~/claudetmp/mq-runner.log, stdout of
 * tools/ci/mq-runner.ts) for the result line of one branch, polling until it appears or a timeout passes.
 */
import { EXIT_NOT_RUN, rcEntry } from './mq-rc';
import { RUNNER_LOG } from './mq-runner-pure';

export { RUNNER_LOG };
/** Default wait timeout in minutes (estimate: one merge:queue run plus a short queue). */
export const DEFAULT_WAIT_MIN = 15;
/** Exit code when the wait times out (as coreutils `timeout`). */
export const EXIT_WAIT_TIMEOUT = 124;
/** Exit code when the runner skipped the branch (0 ahead or missing). */
export const EXIT_WAIT_SKIPPED = EXIT_NOT_RUN;

export interface WaitResult { rc: number; line: string }

/** Newest result line for `branch` in log text: `mq: <branch> rc=<n>[ trailing fields]` or the skip line; undefined when not there yet. */
export function findResult(log: string, branch: string): WaitResult | undefined {
  let last: WaitResult | undefined;
  for (const line of log.split('\n')) {
    const m = /^mq: (\S+) rc=(\d+)(?:\s.*)?$/.exec(line);
    if (m && m[1] === branch) last = { rc: Number(m[2]), line };
    else if (line === `mq: skip ${branch} (0 ahead or missing)`) last = { rc: EXIT_WAIT_SKIPPED, line };
  }
  return last;
}

/** Plain meaning of a runner rc. */
export function rcMeaning(rc: number): string {
  return rcEntry(rc)?.meaning ?? 'not merged';
}

/** One print line for a runner result, or the timeout note when the runner is not done. */
export function rcReport(branch: string, r: WaitResult | undefined): string {
  return r ? `${r.line} (${rcMeaning(r.rc)})` : `queued ${branch}, runner not done`;
}

export interface WaitDeps {
  /** Full runner log text ('' when missing). */
  readLog: () => string;
  now: () => number;
  sleep: (ms: number) => void;
}

/** How much of the old end of the log is remembered to find it again after a trim. */
const ANCHOR_CHARS = 4096;

/**
 * Polls until the branch's result line appears in text written after `before`, the log as it was (default: at the call start);
 * undefined on timeout. The runner trims the log in place (trim-log.sh), so the old end is looked up again by its text; once
 * it has been cut away, everything left is newer.
 */
export function waitForResult(branch: string, timeoutMs: number, d: WaitDeps, pollMs = 5000, before?: string): WaitResult | undefined {
  const seen = before ?? d.readLog();
  const anchor = seen.slice(-ANCHOR_CHARS);
  let start = seen.length;
  const deadline = d.now() + timeoutMs;
  for (;;) {
    const log = d.readLog();
    if (log.slice(start - anchor.length, start) !== anchor) {
      const at = log.lastIndexOf(anchor);
      start = at < 0 ? 0 : at + anchor.length;
    }
    const r = findResult(log.slice(start), branch);
    if (r) return r;
    if (d.now() >= deadline) return undefined;
    d.sleep(pollMs);
  }
}

/** Exit code of `merge:queue --status` when the branch is still in `mq.queue` with no result yet. */
export const EXIT_STATUS_QUEUED = 125;
/** Exit code of `merge:queue --status` when the branch is neither queued nor in the log. */
export const EXIT_STATUS_UNKNOWN = 1;

/** Latest result line for `branch` (a branch re-queued later has several; the last wins); undefined when none. */
export function latestResult(log: string, branch: string): WaitResult | undefined {
  let last: WaitResult | undefined;
  for (const line of log.split('\n')) {
    const r = findResult(line, branch);
    if (r) last = r;
  }
  return last;
}

/** `merge:queue --status <branch>`: final rc line with its meaning, or queued/unknown, from the runner log and queue text. */
export function statusReport(log: string, queueText: string, branch: string): { rc: number; text: string } {
  const r = latestResult(log, branch);
  const queued = queueText.split('\n').some((l) => l.split('\t')[0] === branch);
  if (queued) return { rc: EXIT_STATUS_QUEUED, text: `${branch}: queued, runner not done${r ? ` (earlier result: ${r.line})` : ''}` };
  if (r) return { rc: r.rc, text: rcReport(branch, r) };
  return { rc: EXIT_STATUS_UNKNOWN, text: `${branch}: no result in the runner log and not queued` };
}
