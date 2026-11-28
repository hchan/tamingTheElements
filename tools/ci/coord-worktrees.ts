/**
 * `== unfinished builders ==` block of `pnpm coord:show`: linked worktrees (never the main checkout) whose tree is dirty
 * or whose branch is 0 commits ahead of main. Clean branches that are ahead are fine and not listed. Never throws.
 */
import { execFileSync } from 'node:child_process';

export interface WorktreeInfo { path: string; branch: string }
export type GitRun = (cwd: string, args: string[]) => string;

const defaultRun: GitRun = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 });

/** Parses `git worktree list --porcelain`; skips the first (main) entry, bare and detached entries and the `main` branch. */
export function parseWorktrees(porcelain: string): WorktreeInfo[] {
  const out: WorktreeInfo[] = [];
  porcelain.split('\n\n').forEach((block, i) => {
    if (i === 0) return;
    const path = /^worktree (.+)$/m.exec(block)?.[1];
    const branch = /^branch refs\/heads\/(.+)$/m.exec(block)?.[1];
    if (path && branch && branch !== 'main') out.push({ path, branch });
  });
  return out;
}

export function unfinishedBuilders(trees: readonly WorktreeInfo[], run: GitRun = defaultRun): string[] {
  const lines: string[] = [];
  for (const t of trees) {
    const reasons: string[] = [];
    try {
      const dirty = run(t.path, ['status', '--porcelain']).split('\n').filter(Boolean).length;
      if (dirty > 0) reasons.push(`${String(dirty)} uncommitted file(s)`);
      if (Number(run(t.path, ['rev-list', '--count', 'main..HEAD']).trim()) === 0) reasons.push('0 commits ahead of main');
    } catch { continue; }
    if (reasons.length) lines.push(`${t.branch} | ${t.path} | ${reasons.join(', ')}`);
  }
  return lines;
}

export function unfinishedText(cwd: string, run: GitRun = defaultRun): string {
  try {
    const lines = unfinishedBuilders(parseWorktrees(run(cwd, ['worktree', 'list', '--porcelain'])), run);
    return lines.length ? lines.join('\n') : '(none)';
  } catch { return '(unavailable)'; }
}
