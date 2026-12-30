/**
 * Slot 23's wait for a PC gate still pending at the precheck-green sha. A verdict is only recorded when something collects the job, and the
 * coordinator's `pc:gate tick` may not be running, so each probe collects it here, under the tick lease. It only polls and fetches: never a
 * submit (a timeout is not requeued) and never a cancel. CLI `tsx tools/ci/push-slot-pc-wait.ts <sha>`: exit 0 once the gate is no longer
 * pending at `sha`, 1 while it is, 2 usage. Bounded by wait-until.sh. Tests: tests/repo/push-slot-pc-wait.test.ts.
 */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { releaseLease } from './lease';
import { realDeps, TICK_LEASE_TTL_MS, type Deps } from './pc-gate';
import { collect } from './pc-gate-collect';
import { readStored, writeStored, type StoredStatus } from './pc-gate-store';
import { acquireTickLease } from './tick-lock';

const pendingAt = (s: StoredStatus, sha: string): boolean => s.state === 'pending' && s.sha === sha;

/** One probe: collect the job pending at `sha` when it has finished. True when the gate is no longer pending at `sha`. */
export async function collectPendingGate(d: Deps, sha: string): Promise<boolean> {
  if (!pendingAt(readStored(d.dir), sha)) return true;
  const held = acquireTickLease(join(d.dir, 'locks'), 'pc-gate-tick', { ttlHard: TICK_LEASE_TTL_MS, heartbeatMs: TICK_LEASE_TTL_MS / 3 });
  if (!held) return false; // a tick is at work; the next probe reads what it left
  try {
    // Re-read under the lease: a tick may have just collected or replaced the job.
    const s = readStored(d.dir);
    if (!pendingAt(s, sha)) return true;
    if (!s.rawId) return false;
    const next = await collect(d, s, { requeue: false });
    if (next.state === 'pending') return false;
    writeStored(d.dir, next);
    return true;
  } finally {
    releaseLease(held.lease);
  }
}

type Spawn = (cmd: string, args: string[], o: { cwd: string; stdio: 'inherit' }) => { status: number | null };

/** The slot's real `waitForPcGate`: wait-until.sh (which clamps one wait to 1 h) around this file's CLI. */
export function realWaitForPcGate(repo: string, intervalS: number, spawn: Spawn = spawnSync): (sha: string, maxMs: number) => boolean {
  return (sha, maxMs) => spawn('sh', ['tools/ci/wait-until.sh', '--timeout', String(Math.max(1, Math.floor(maxMs / 1000))), '--interval', String(intervalS),
    '--', 'corepack', 'pnpm', 'exec', 'tsx', 'tools/ci/push-slot-pc-wait.ts', sha], { cwd: repo, stdio: 'inherit' }).status === 0;
}

export async function main(argv: readonly string[], deps: () => Deps = realDeps): Promise<number> {
  const sha = argv[0];
  if (!sha) { process.stderr.write('usage: push-slot-pc-wait.ts <sha>\n'); return 2; }
  return (await collectPendingGate(deps(), sha)) ? 0 : 1;
}

if (process.argv[1]?.endsWith('push-slot-pc-wait.ts')) void main(process.argv.slice(2)).then((c) => process.exit(c));
