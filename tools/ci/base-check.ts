/**
 * Builder base check: `pnpm exec tsx tools/ci/base-check.ts [--fix]` run in a worktree before any work.
 * Builder worktrees are often cut from a stale base and then report reds main already fixed. Prints one line
 * (`fresh`, `behind <n>`, or `diverged: <n> own commits, <m> behind`); exits 0 when HEAD contains main, else 9.
 * Also prints a stale-fork warning when more than 20 first-parent commits behind main.
 * `--fix` resets the branch to main (`git checkout -B <branch> main`) only when the worktree is clean and has no
 * commits of its own; a branch with own commits is never touched (rebase by hand).
 */
import { spawnSync } from 'node:child_process';

export const EXIT_BASE_STALE = 9;

export type BaseVerdict = { kind: 'fresh' } | { kind: 'behind'; behind: number } | { kind: 'diverged'; ahead: number; behind: number };

export const classifyBase = (ahead: number, behind: number): BaseVerdict =>
  behind === 0 ? { kind: 'fresh' } : ahead === 0 ? { kind: 'behind', behind } : { kind: 'diverged', ahead, behind };

export const describeBase = (v: BaseVerdict): string =>
  v.kind === 'fresh' ? 'fresh' : v.kind === 'behind' ? `behind ${String(v.behind)}` : `diverged: ${String(v.ahead)} own commits, ${String(v.behind)} behind`;

export const STALE_FORK_THRESHOLD = 20;

/** Warning line when the fork is more than 20 first-parent commits behind main, else null. */
export const staleForkWarning = (firstParentBehind: number): string | null =>
  firstParentBehind > STALE_FORK_THRESHOLD
    ? `WARNING: stale fork, ${String(firstParentBehind)} first-parent commits behind main (limit ${String(STALE_FORK_THRESHOLD)}); size and lint reds may already be fixed on main. Rebase onto main (git rebase main, or --fix if you have no commits) before running any gate.`
    : null;

/** A reset is safe only for a clean worktree sitting purely behind main. */
export const canReset = (v: BaseVerdict, dirty: boolean): boolean => v.kind === 'behind' && !dirty;

/** Both shas as report lines; a worktree with no own commits whose HEAD is not main is a loud mismatch. */
export const shaReport = (head: string, main: string, ahead: number): { ok: boolean; lines: string[] } => {
  const lines = [`HEAD ${head}`, `main ${main}`];
  const ok = ahead > 0 || head === main;
  if (!ok) lines.push('MISMATCH: HEAD is not main although the worktree has no own commits; do not claim fresh, rebase onto main by hand');
  return { ok, lines };
};

const git = (args: string[]): { rc: number; out: string } => {
  const r = spawnSync('git', args, { encoding: 'utf8' });
  return { rc: r.status ?? 1, out: r.stdout.trim() };
};

if (process.argv[1]?.endsWith('base-check.ts')) {
  const count = (range: string): number => Number(git(['rev-list', '--count', range]).out);
  const v = classifyBase(count('main..HEAD'), count('HEAD..main'));
  const finish = (code: number): never => {
    const rep = shaReport(git(['rev-parse', 'HEAD']).out, git(['rev-parse', 'main']).out, count('main..HEAD'));
    for (const l of rep.lines) console.log(l);
    process.exit(rep.ok ? code : EXIT_BASE_STALE);
  };
  console.log(describeBase(v));
  const warn = staleForkWarning(count('--first-parent HEAD..main'));
  if (warn) console.log(warn);
  if (v.kind === 'fresh') finish(0);
  if (process.argv.includes('--fix')) {
    const branch = git(['branch', '--show-current']).out;
    if (!canReset(v, git(['status', '--porcelain']).out !== '')) {
      console.log('not reset: worktree dirty or has own commits; rebase by hand');
    } else if (branch && git(['checkout', '-B', branch, 'main']).rc === 0) {
      console.log(`reset ${branch} to main; run corepack pnpm install --frozen-lockfile if node_modules is missing`);
      finish(0);
    }
  }
  finish(EXIT_BASE_STALE);
}
