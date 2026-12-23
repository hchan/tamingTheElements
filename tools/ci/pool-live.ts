/**
 * Builders that look finished but are not: a worktree whose own process (a cpu-slot holder `cpu-slot-N` or waiter `cpu-wait-<pid>`, e.g. a
 * background balance sim) is still alive. Used by .claude/hooks/stop-agent-pool.sh, which counts each such worktree as a live builder.
 * CLI (no arguments): reads the owner.json files under $TTE_CPU_LOCK_ROOT (the <git common dir>/tte-cpu-slots dir) and prints one live worktree path per line.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rejectArgs } from '../assets/bake-rig-args';

export interface SlotOwner { pid: number; cwd: string }

const WORKTREE_RE = /^(.*[\\/]\.claude[\\/]worktrees[\\/][^\\/]+)(?:[\\/]|$)/;

/** Pure: distinct `.claude/worktrees/<slug>` roots that own at least one live slot holder or waiter. First-seen order. */
export function liveWorktrees(owners: readonly SlotOwner[], isAlive: (pid: number) => boolean): string[] {
  const out: string[] = [];
  for (const o of owners) {
    const m = WORKTREE_RE.exec(o.cwd);
    const wt = m?.[1];
    if (wt === undefined || out.includes(wt) || !isAlive(o.pid)) continue;
    out.push(wt);
  }
  return out;
}

/** Reads `<root>/cpu-slot-*` and `<root>/cpu-wait-*` lock dirs' owner.json; unreadable entries are skipped. */
export function readOwners(root: string): SlotOwner[] {
  const out: SlotOwner[] = [];
  for (const name of readdirSync(root)) {
    if (!/^cpu-(slot|wait)-[\w-]+\.lock$/.test(name) && !/^cpu-(slot|wait)-[\w-]+$/.test(name)) continue;
    try {
      const o = JSON.parse(readFileSync(join(root, name, 'owner.json'), 'utf8')) as Partial<SlotOwner>;
      if (typeof o.pid === 'number' && typeof o.cwd === 'string') out.push({ pid: o.pid, cwd: o.cwd });
    } catch { /* not a lock dir, or gone */ }
  }
  return out;
}

const pidUp = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; } };

if (process.argv[1]?.endsWith('pool-live.ts')) {
  rejectArgs(process.argv.slice(2), 'tsx tools/ci/pool-live.ts');
  const root = process.env.TTE_CPU_LOCK_ROOT ?? '';
  if (root !== '' && existsSync(root)) for (const w of liveWorktrees(readOwners(root), pidUp)) console.log(w);
}
