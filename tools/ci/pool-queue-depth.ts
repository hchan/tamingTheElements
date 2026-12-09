/**
 * cpu-slot queue depth for refill decisions: gates waiting for a slot (live `cpu-wait-<pid>` tickets) are invisible to load1.
 * Used by .claude/hooks/stop-agent-pool.sh (`--want N` prints JSON; `--target` prints the pool target, poolTarget; `--at-cap` exits 0 silently at or over QUEUE_DEPTH_CAP, else 1; an unreadable dir is depth -1, exit 1, stderr WARN; `--want` prints depth -1, which the hook's digit-only parse skips) and `pnpm coord:show` (depthLine).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { queuePosition, slotCount } from './cpu-slot';
import { flagValue } from './flag-arg';

/** ESTIMATE, not a measurement (idea queue-depth-cap-measure: gate wait versus depth over a day is still owed). At or above this many waiting gates a launch only deepens the queue: launch at most QUEUE_DEPTH_MAX_LAUNCH. */
export const QUEUE_DEPTH_CAP = 4;
export const QUEUE_DEPTH_MAX_LAUNCH = 1;

/** Owner 2026-12-01 (token efficiency; hard max raised 15 to 20 the same day on owner request): the pool follows cpu-slot capacity. Builders beyond slots + POOL_BUFFER only queue (measured: 15 builders on 2 slots gave an 11-deep queue). */
export const POOL_BUFFER = 5;
export const POOL_HARD_MAX = 20;
/** Fallback when the helper cannot run (default TTE_CPU_SLOTS 2 + POOL_BUFFER); the hook uses the same number. */
export const POOL_DEFAULT_TARGET = 7;

/** Pure: builders to keep alive. Slots 0 means cpu-slot passthrough (no slot limit), so the hard max applies. */
export function poolTarget(slots: number): number {
  return slots <= 0 ? POOL_HARD_MAX : Math.min(POOL_HARD_MAX, slots + POOL_BUFFER);
}

/** Pure: a positive integer string clamped to POOL_HARD_MAX, else undefined (empty, non-numeric, zero, negative, decimal). */
export function parseTarget(text: string | undefined): number | undefined {
  const t = (text ?? '').trim();
  if (!/^\d+$/.test(t)) return undefined;
  const n = Number(t);
  return n < 1 ? undefined : Math.min(POOL_HARD_MAX, n);
}

/** Pure, owner 2026-12-01: env TTE_POOL_TARGET, else the one-integer file .claude/agent-pool.target (gitignored), else poolTarget(slots). Invalid values fall through. */
export function resolvePoolTarget(slots: number, envVal: string | undefined, fileText: string | undefined): number {
  return parseTarget(envVal) ?? parseTarget(fileText) ?? poolTarget(slots);
}

/** The override file: $TTE_POOL_TARGET_FILE, else <$CLAUDE_PROJECT_DIR or cwd>/.claude/agent-pool.target. Missing file is undefined. */
export function readTargetFile(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const f = env['TTE_POOL_TARGET_FILE'] || join(env['CLAUDE_PROJECT_DIR'] || process.cwd(), '.claude', 'agent-pool.target');
  try { return readFileSync(f, 'utf8'); } catch { return undefined; }
}

/** Depth value meaning "could not be read" (never an empty queue). */
export const DEPTH_UNKNOWN = -1;

/** Live waiters under <lock root>; a missing dir (ENOENT) is 0, any other error is DEPTH_UNKNOWN with a stderr WARN. Never throws. */
export function queueDepth(root: string): number {
  try { return queuePosition(root, 0).total; } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return 0;
    process.stderr.write(`WARN pool-queue-depth: unreadable ${root}: ${e instanceof Error ? e.message : String(e)}\n`);
    return DEPTH_UNKNOWN;
  }
}

/** Pure: how many builders to launch given the wanted number and the queue depth. */
export function launchCap(want: number, depth: number): number {
  return depth >= QUEUE_DEPTH_CAP || depth < 0 ? Math.min(want, QUEUE_DEPTH_MAX_LAUNCH) : want;
}

export function depthLine(depth: number, load1: number): string {
  if (depth < 0) return `load1 ${load1.toFixed(1)}, cpu-slot queue depth UNKNOWN (cap ${String(QUEUE_DEPTH_CAP)})`;
  return `load1 ${load1.toFixed(1)}, cpu-slot queue depth ${String(depth)} (cap ${String(QUEUE_DEPTH_CAP)})`;
}

export function lockRoot(env: NodeJS.ProcessEnv = process.env): string {
  const o = env['TTE_CPU_LOCK_ROOT'];
  if (o) return o;
  const g = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim();
  return join(resolve(g), 'tte-cpu-slots');
}

/** Pure: the queue is at or over the cap, so another launch only deepens it (the stop hook stays quiet). Unknown (negative) is NOT at cap: --at-cap exits 1 and the hook keeps ordering launches (launchCap limits them to one). */
export function atCap(depth: number): boolean {
  return depth >= QUEUE_DEPTH_CAP;
}

/** Pure: the `--want` value of argv. 0 when absent; null when it is not a non-negative integer (the CLI then exits 2). */
export function parseWant(argv: readonly string[]): number | null {
  if (!argv.includes('--want') && !argv.some((a) => a.startsWith('--want='))) return 0;
  const v = flagValue(argv, '--want');
  return v !== undefined && /^\d+$/.test(v) ? Number(v) : null;
}

if (process.argv[1]?.endsWith('pool-queue-depth.ts') && process.argv.includes('--at-cap')) {
  let d = 0;
  try { d = queueDepth(lockRoot()); } catch { /* no git: depth 0 */ }
  process.exitCode = atCap(d) ? 0 : 1; // exit 0 = at cap, 1 = a launchable gap; prints nothing
} else if (process.argv[1]?.endsWith('pool-queue-depth.ts') && process.argv.includes('--target')) {
  process.stdout.write(`${String(resolvePoolTarget(slotCount(process.env), process.env['TTE_POOL_TARGET'], readTargetFile()))}\n`);
} else if (process.argv[1]?.endsWith('pool-queue-depth.ts')) {
  const want = parseWant(process.argv);
  if (want === null) {
    process.stderr.write('usage: pool-queue-depth.ts [--want N] (N a non-negative integer) | --target | --at-cap\n');
    process.exitCode = 2;
  } else {
    let depth = 0;
    try { depth = queueDepth(lockRoot()); } catch { /* no git: depth 0 */ }
    process.stdout.write(`${JSON.stringify({ depth, cap: QUEUE_DEPTH_CAP, maxLaunch: launchCap(want, depth) })}\n`);
  }
}
