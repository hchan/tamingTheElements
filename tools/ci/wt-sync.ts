/**
 * pnpm wt:sync: fast-forward the current worktree to local `main`. Isolated agent worktrees are cut from the last pushed commit, which can be
 * thousands of commits behind local main. Refuses when dirty or diverged (not an ancestor of main). Exit 0 ok, 1 refused.
 */
import { execFileSync } from 'node:child_process';

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

export function syncToMain(cwd: string, base = 'main'): { ok: boolean; msg: string } {
  if (git(cwd, 'status', '--porcelain')) return { ok: false, msg: 'refused: worktree is dirty' };
  try {
    git(cwd, 'merge-base', '--is-ancestor', 'HEAD', base);
  } catch {
    return { ok: false, msg: `refused: HEAD has diverged from ${base}` };
  }
  git(cwd, 'merge', '--ff-only', base);
  return { ok: true, msg: `at ${git(cwd, 'rev-parse', '--short', 'HEAD')}` };
}

if (process.argv[1]?.endsWith('wt-sync.ts')) {
  const r = syncToMain(process.cwd());
  console[r.ok ? 'log' : 'error'](`wt:sync ${r.msg}`);
  process.exit(r.ok ? 0 : 1);
}
