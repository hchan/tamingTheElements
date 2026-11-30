/**
 * Pure helper for `mq-add.ts --wait`: scans the serial runner's log (~/claudetmp/mq-runner.log, stdout of
 * tools/ci/mq-runner.ts) for the result line of one branch, polling until it appears or a timeout passes.
 */
import { RUNNER_LOG } from './mq-runner-pure';

export { RUNNER_LOG };
/** Default wait timeout in minutes (estimate: one merge:queue run plus a short queue). */
export const DEFAULT_WAIT_MIN = 15;
/** Exit code when the wait times out (as coreutils `timeout`). */
export const EXIT_WAIT_TIMEOUT = 124;
/** Exit code when the runner skipped the branch (0 ahead or missing). */
export const EXIT_WAIT_SKIPPED = 3;

export interface WaitResult { rc: number; line: string }

/** Result line for `branch` in log text: `mq: <branch> rc=<n>` or the skip line; undefined when not there yet. */
export function findResult(log: string, branch: string): WaitResult | undefined {
  for (const line of log.split('\n')) {
    const m = /^mq: (\S+) rc=(\d+)\s*$/.exec(line);
    if (m && m[1] === branch) return { rc: Number(m[2]), line };
    if (line === `mq: skip ${branch} (0 ahead or missing)`) return { rc: EXIT_WAIT_SKIPPED, line };
  }
  return undefined;
}

/** Default bounded wait (seconds) for the runner's rc line after queuing; env TTE_MQ_RC_WAIT_S overrides, 0 disables. */
export const DEFAULT_RC_WAIT_S = 60;

/** Plain meaning of a runner rc. */
export function rcMeaning(rc: number): string {
  if (rc === 0) return 'merged';
  if (rc === 4) return 'conflict';
  if (rc === 8) return 'behind main';
  return 'not merged';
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

/** Polls until the branch's result line appears in text written after `from` (default: the call start); undefined on timeout. */
export function waitForResult(branch: string, timeoutMs: number, d: WaitDeps, pollMs = 5000, from?: number): WaitResult | undefined {
  const start = from ?? d.readLog().length;
  const deadline = d.now() + timeoutMs;
  for (;;) {
    const r = findResult(d.readLog().slice(start), branch);
    if (r) return r;
    if (d.now() >= deadline) return undefined;
    d.sleep(pollMs);
  }
}
