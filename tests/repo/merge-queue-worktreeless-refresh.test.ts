import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ensureForkFresh, forkBehind, MAX_FORK_BEHIND, parseMergeTreeConflicts } from '../../tools/ci/merge-queue-pure';
import { branchHasWorktree, refreshWithoutWorktree } from '../../tools/ci/merge-queue-worktree';
import { EXIT_STALE_BASE, refusalSuffix } from '../../tools/ci/mq-runner-pure';

const scratch = resolve(__dirname, '../../.scratch');
const sh = (cwd: string, ...a: string[]): string => execFileSync('git', a, { cwd, encoding: 'utf8', timeout: 30_000 }).trim();

/** Repo on main with `shared.txt`; branch `b` forks, then main gains `n` commits (the last one touches `main-side.txt`, or `shared.txt` when conflicting). */
function repo(n: number, conflict: boolean): string {
  mkdirSync(scratch, { recursive: true });
  const d = mkdtempSync(join(scratch, 'wtless-'));
  sh(d, 'init', '-q', '-b', 'main');
  sh(d, 'config', 'user.email', 't@t');
  sh(d, 'config', 'user.name', 't');
  writeFileSync(join(d, 'shared.txt'), 'base\n');
  sh(d, 'add', '.');
  sh(d, 'commit', '-q', '-m', 'base');
  sh(d, 'branch', 'b');
  sh(d, 'checkout', '-q', 'b');
  writeFileSync(join(d, conflict ? 'shared.txt' : 'b-side.txt'), 'branch\n');
  sh(d, 'add', '.');
  sh(d, 'commit', '-q', '-m', 'branch work');
  sh(d, 'checkout', '-q', 'main');
  for (let i = 0; i < n; i++) sh(d, 'commit', '-q', '--allow-empty', '-m', `m${String(i)}`);
  writeFileSync(join(d, conflict ? 'shared.txt' : 'main-side.txt'), 'main\n');
  sh(d, 'add', '.');
  sh(d, 'commit', '-q', '-m', 'main side');
  sh(d, 'checkout', '-q', '--detach');
  return d;
}

describe('merge:queue worktree-less refresh', () => {
  it('refreshes a stale conflict-free branch; the new merge-base is main', () => {
    const d = repo(MAX_FORK_BEHIND + 2, false);
    const old = sh(d, 'rev-parse', 'b');
    expect(branchHasWorktree('b', d)).toBe(false);
    const r = ensureForkFresh('b', {
      behind: () => forkBehind('b', d, 'main'),
      rebase: () => false,
      hasWorktree: () => branchHasWorktree('b', d),
      refresh: () => refreshWithoutWorktree('b', d, 'main'),
    });
    expect(r).toEqual({ ok: true, rebased: true });
    expect(sh(d, 'merge-base', 'b', 'main')).toBe(sh(d, 'rev-parse', 'main'));
    expect(sh(d, 'rev-parse', 'b^1')).toBe(old);
    expect(sh(d, 'show', 'b:b-side.txt')).toBe('branch');
    expect(sh(d, 'show', 'b:main-side.txt')).toBe('main');
  });

  it('refuses a conflicting branch, names the files and leaves the ref alone', () => {
    const d = repo(MAX_FORK_BEHIND + 2, true);
    const old = sh(d, 'rev-parse', 'b');
    const r = ensureForkFresh('b', {
      behind: () => forkBehind('b', d, 'main'),
      rebase: () => false,
      hasWorktree: () => false,
      refresh: () => refreshWithoutWorktree('b', d, 'main'),
    });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.message).toContain('conflicts in: shared.txt');
    expect(sh(d, 'rev-parse', 'b')).toBe(old);
  });

  it('never moves the ref of a branch that has a worktree', () => {
    let refreshed = 0;
    const r = ensureForkFresh('b', { behind: () => 99, rebase: () => false, hasWorktree: () => true, refresh: () => (refreshed++, { ok: true }) });
    expect(r.ok).toBe(false);
    expect(refreshed).toBe(0);
  });

  it('parses merge-tree conflict output', () => {
    expect(parseMergeTreeConflicts('abc123\na.ts\nb.ts\n\nAuto-merging a.ts\nCONFLICT (content): x\n')).toEqual(['a.ts', 'b.ts']);
    expect(parseMergeTreeConflicts('abc123\n')).toEqual([]);
  });

  it('the runner WHY text states the real merge:queue limit', () => {
    expect(refusalSuffix(EXIT_STALE_BASE)).toContain(`more than ${String(MAX_FORK_BEHIND)} first-parent commits`);
  });
});
