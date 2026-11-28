import { describe, expect, it } from 'vitest';
import { formatStalled, parseBuilderWorktrees, stalledBuilders, type WtGit } from '../../tools/ci/stalled-builders';

const porcelain = [
  'worktree /r/tte\nHEAD a\nbranch refs/heads/main',
  'worktree /r/tte/.claude/worktrees/b-dirty\nHEAD b\nbranch refs/heads/wp-dirty',
  'worktree /r/tte/.claude/worktrees/b-zero\nHEAD c\nbranch refs/heads/wp-zero',
  'worktree /r/tte/.claude/worktrees/b-ok\nHEAD d\nbranch refs/heads/wp-ok',
  'worktree /r/tte/.claude/worktrees/b-detached\nHEAD e\ndetached',
].join('\n\n') + '\n';

const fake: WtGit = {
  dirtyCount: (p) => (p.endsWith('b-dirty') ? 3 : 0),
  aheadOfMain: (p) => (p.endsWith('b-ok') ? 2 : 0),
};

describe('stalled builders', () => {
  it('keeps only builder worktrees on a branch', () => {
    expect(parseBuilderWorktrees(porcelain).map((w) => w.branch)).toEqual(['wp-dirty', 'wp-zero', 'wp-ok']);
  });
  it('flags dirty and 0-ahead, not clean ahead', () => {
    const rows = stalledBuilders(parseBuilderWorktrees(porcelain), fake);
    expect(rows.map((r) => [r.branch, r.reason])).toEqual([
      ['wp-dirty', '3 uncommitted file(s)'],
      ['wp-zero', '0 commits ahead of main'],
    ]);
    expect(formatStalled(rows)).toContain('wp-zero');
    expect(formatStalled([])).toBe('(none)');
  });
});
