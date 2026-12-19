/**
 * mq-add.sh stale-base precheck: `tsx tools/ci/mq-add-stale-base.ts <branch>` (run inside the repo that holds main).
 * Exit 0 when the branch base is fresh enough; exit 74 (MQ_ADD_STALE_BASE_RC) with the refusal on stderr when main is more than
 * MAX_FORK_BEHIND first-parent commits ahead of the branch (the runner would give rc 8 after waiting in the queue).
 * Uses merge:queue's own fork-distance rule and constant (merge-queue-pure.ts), never a second number.
 */
import { spawnSync } from 'node:child_process';
import { MAX_FORK_BEHIND, forkBehind } from './merge-queue-pure';

/** Spare code between mq-rc.ts MQ_ADD_* (64-73) and the gate codes (75-77); unique to this refusal. */
export const MQ_ADD_STALE_BASE_RC = 74;

export const staleBaseRefusal = (branch: string, behind: number, max: number = MAX_FORK_BEHIND): string =>
  `mq-add: refused ${branch}: base is ${String(behind)} commits behind main (limit ${String(max)}); the runner would fail it with rc=8. Fix: git -C <worktree> merge main, then re-run mq-add`;

export function checkStaleBase(branch: string, cwd: string = process.cwd()): { rc: number; message?: string } {
  const base = spawnSync('git', ['merge-base', 'main', branch], { encoding: 'utf8', cwd, timeout: 60_000 }).stdout.trim();
  const behind = forkBehind(`${base}`, cwd, 'main');
  if (behind <= MAX_FORK_BEHIND) return { rc: 0 };
  return { rc: MQ_ADD_STALE_BASE_RC, message: staleBaseRefusal(branch, behind) };
}

if (process.argv[1]?.endsWith('mq-add-stale-base.ts')) {
  const branch = process.argv[2];
  if (!branch) { console.error('usage: mq-add-stale-base.ts <branch>'); process.exit(64); }
  const r = checkStaleBase(branch, process.argv[3]);
  if (r.message) console.error(r.message);
  process.exit(r.rc);
}
