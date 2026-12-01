/**
 * cpu-slot queue depth for refill decisions: gates waiting for a slot (live `cpu-wait-<pid>` tickets) are invisible to load1.
 * Used by .claude/hooks/stop-agent-pool.sh (`--want N` prints JSON) and `pnpm coord:show` (depthLine).
 */
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { queuePosition } from './cpu-slot';

/** ESTIMATE, not a measurement (idea queue-depth-cap-measure: gate wait versus depth over a day is still owed). At or above this many waiting gates a launch only deepens the queue: launch at most QUEUE_DEPTH_MAX_LAUNCH. */
export const QUEUE_DEPTH_CAP = 4;
export const QUEUE_DEPTH_MAX_LAUNCH = 1;

/** Live waiters under <lock root>; a missing dir is 0. Never throws. */
export function queueDepth(root: string): number {
  try { return queuePosition(root, 0).total; } catch { return 0; }
}

/** Pure: how many builders to launch given the wanted number and the queue depth. */
export function launchCap(want: number, depth: number): number {
  return depth >= QUEUE_DEPTH_CAP ? Math.min(want, QUEUE_DEPTH_MAX_LAUNCH) : want;
}

export function depthLine(depth: number, load1: number): string {
  return `load1 ${load1.toFixed(1)}, cpu-slot queue depth ${String(depth)} (cap ${String(QUEUE_DEPTH_CAP)})`;
}

export function lockRoot(env: NodeJS.ProcessEnv = process.env): string {
  const o = env['TTE_CPU_LOCK_ROOT'];
  if (o) return o;
  const g = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim();
  return join(resolve(g), 'tte-cpu-slots');
}

if (process.argv[1]?.endsWith('pool-queue-depth.ts')) {
  const wi = process.argv.indexOf('--want');
  const want = wi > 0 ? Number(process.argv[wi + 1]) : 0;
  let depth = 0;
  try { depth = queueDepth(lockRoot()); } catch { /* no git: depth 0 */ }
  process.stdout.write(`${JSON.stringify({ depth, cap: QUEUE_DEPTH_CAP, maxLaunch: launchCap(want, depth) })}\n`);
}
