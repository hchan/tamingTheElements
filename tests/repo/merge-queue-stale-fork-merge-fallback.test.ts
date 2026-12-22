import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { branchHasWorktree, mergeMainInWorktree, rebaseInWorktree } from '../../tools/ci/merge-queue-worktree';
import { ensureForkFresh, forkBehind } from '../../tools/ci/merge-queue-pure';

const root = resolve('.scratch', 'merge-queue-stale-fork-merge-fallback');
const git = (cwd: string, ...a: string[]): string =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', timeout: 60_000 });
const put = (d: string, f: string, text: string, msg: string): void => {
  writeFileSync(resolve(d, f), text);
  git(d, 'add', '.');
  git(d, 'commit', '-q', '-m', msg);
};

/** main is `ahead` commits past the fork; branch b (in its own worktree) edits g.txt then reverts it (a rebase replays the first edit and conflicts, a merge sees no change) and holds a merge commit. */
function setup(name: string, conflictWithMain: boolean): { d: string; wt: string } {
  const d = resolve(root, name);
  rmSync(d, { recursive: true, force: true });
  mkdirSync(d, { recursive: true });
  git(d, 'init', '-q', '-b', 'main');
  put(d, 'g.txt', 'x\n', 'base');
  const wt = resolve(root, `${name}-wt`);
  rmSync(wt, { recursive: true, force: true });
  git(d, 'worktree', 'add', '-q', '-b', 'b', wt, 'main');
  put(wt, 'g.txt', 'a\n', 'b1');
  git(wt, 'checkout', '-q', '-b', 'side');
  put(wt, 'h.txt', 'h\n', 's1');
  git(wt, 'checkout', '-q', 'b');
  git(wt, 'merge', '-q', '--no-ff', 'side', '-m', 'Merge side');
  put(wt, 'g.txt', 'x\n', 'b2 revert');
  put(d, 'g.txt', conflictWithMain ? 'm\n' : 'x\n', 'main edits g');
  for (let i = 0; i < 25; i++) put(d, 'f.txt', String(i), `c${String(i)}`);
  return { d, wt };
}

describe('merge:queue stale fork: merge fallback when the rebase fails', () => {
  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });
  it('refreshes a 25+ behind branch with a merge commit and a worktree by merging main', () => {
    const { d, wt } = setup('clean', true);
    expect(forkBehind('b', d, 'main')).toBeGreaterThan(20);
    expect(branchHasWorktree('b', d)).toBe(true);
    const r = ensureForkFresh('b', {
      behind: () => forkBehind('b', d, 'main'),
      rebase: () => rebaseInWorktree('b', d),
      hasWorktree: () => branchHasWorktree('b', d),
      mergeInWorktree: () => mergeMainInWorktree('b', d),
    });
    expect(r).toEqual({ ok: true, rebased: true });
    expect(git(wt, 'status', '--porcelain')).toBe('');
    expect(forkBehind('b', d, 'main')).toBe(0);
  });
  it('aborts the merge and refuses when main really conflicts', () => {
    const { d, wt } = setup('conflict', true);
    writeFileSync(resolve(wt, 'g.txt'), 'z\n');
    git(wt, 'commit', '-q', '-am', 'b3 keep change');
    const tip = git(wt, 'rev-parse', 'HEAD');
    const r = ensureForkFresh('b', {
      behind: () => forkBehind('b', d, 'main'),
      rebase: () => rebaseInWorktree('b', d),
      hasWorktree: () => branchHasWorktree('b', d),
      mergeInWorktree: () => mergeMainInWorktree('b', d),
    });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.message).toContain('conflicts in: g.txt');
    expect(git(wt, 'rev-parse', 'HEAD')).toBe(tip);
    expect(git(wt, 'status', '--porcelain')).toBe('');
  });
});
