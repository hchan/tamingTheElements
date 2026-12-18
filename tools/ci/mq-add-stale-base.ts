/**
 * mq-add.sh stale-base precheck: `tsx tools/ci/mq-add-stale-base.ts <branch>` (run inside the repo that holds main).
 * Exit 0 when the branch base is fresh enough; exit 74 (MQ_ADD_STALE_BASE_RC) with the refusal on stderr when main is more than
 * MAX_BASE_BEHIND first-parent commits ahead of the branch (the runner would give rc 8 after waiting in the queue).
 * Uses the runner's own check and threshold (mq-runner-pure.ts), never a second number.
 */
import { spawnSync } from 'node:child_process';
import { MAX_BASE_BEHIND, isStaleBase, staleBaseArgs } from './mq-runner-pure';

/** Spare code between mq-rc.ts MQ_ADD_* (64-73) and the gate codes (75-77); unique to this refusal. */
export const MQ_ADD_STALE_BASE_RC = 74;

export const staleBaseRefusal = (branch: string, behind: number, max: number = MAX_BASE_BEHIND): string =>
  `mq-add: refused ${branch}: base is ${String(behind)} commits behind main (limit ${String(max)}); the runner would fail it with rc=8. Fix: git -C <worktree> merge main, then re-run mq-add`;

const git = (args: string[]): { status: number | null; out: string } => {
  const r = spawnSync('git', args, { encoding: 'utf8' });
  return { status: r.status, out: r.stdout.trim() };
};

export function checkStaleBase(branch: string): { rc: number; message?: string } {
  if (!isStaleBase(git(staleBaseArgs(branch)).status)) return { rc: 0 };
  const base = git(['merge-base', 'main', branch]).out;
  const behind = Number(git(['rev-list', '--first-parent', '--count', `${base}..main`]).out);
  return { rc: MQ_ADD_STALE_BASE_RC, message: staleBaseRefusal(branch, behind) };
}

if (process.argv[1]?.endsWith('mq-add-stale-base.ts')) {
  const branch = process.argv[2];
  if (!branch) { console.error('usage: mq-add-stale-base.ts <branch>'); process.exit(64); }
  const r = checkStaleBase(branch);
  if (r.message) console.error(r.message);
  process.exit(r.rc);
}
