import { describe, expect, it } from 'vitest';
import { parseWorktrees, unfinishedBuilders, unfinishedText, type GitRun } from '../../tools/ci/coord-worktrees';

const porcelain = [
  'worktree /r\nHEAD aaa\nbranch refs/heads/main',
  'worktree /w/dirty\nHEAD bbb\nbranch refs/heads/b-dirty',
  'worktree /w/zero\nHEAD ccc\nbranch refs/heads/b-zero',
  'worktree /w/ok\nHEAD ddd\nbranch refs/heads/b-ok',
  'worktree /w/det\nHEAD eee\ndetached',
].join('\n\n') + '\n';

const fake: GitRun = (cwd, args) => {
  if (args[0] === 'worktree') return porcelain;
  if (args[0] === 'status') return cwd === '/w/dirty' ? ' M a.ts\n?? b.ts\n' : '';
  return cwd === '/w/zero' || cwd === '/w/dirty' ? '0\n' : '2\n';
};

describe('coord-worktrees', () => {
  it('skips the main checkout and detached trees', () => {
    expect(parseWorktrees(porcelain).map((t) => t.branch)).toEqual(['b-dirty', 'b-zero', 'b-ok']);
  });
  it('lists dirty and 0-ahead builders with a reason, not clean ahead ones', () => {
    const out = unfinishedBuilders(parseWorktrees(porcelain), fake);
    expect(out).toEqual(['b-dirty | /w/dirty | 2 uncommitted file(s), 0 commits ahead of main', 'b-zero | /w/zero | 0 commits ahead of main']);
    expect(unfinishedText('/r', fake)).toContain('b-zero');
    expect(unfinishedText('/r', fake)).not.toContain('b-ok');
  });
  it('reports (none) and never throws', () => {
    expect(unfinishedText('/r', () => { throw new Error('x'); })).toBe('(unavailable)');
    expect(unfinishedText('/r', (_c, a) => (a[0] === 'worktree' ? 'worktree /r\nbranch refs/heads/main\n' : ''))).toBe('(none)');
  });
});
