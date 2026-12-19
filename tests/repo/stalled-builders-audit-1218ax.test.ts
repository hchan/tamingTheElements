import { describe, expect, it } from 'vitest';
import { formatStalled, parseBuilderWorktrees, stalledBuilders, type WtGit } from '../../tools/ci/stalled-builders';

const git = (dirty: Record<string, number>, ahead: Record<string, number>): WtGit => ({
  dirtyCount: (p) => dirty[p] ?? 0,
  aheadOfMain: (p) => ahead[p] ?? 1,
});

describe('stalled-builders audit (1218ax)', () => {
  it('parseBuilderWorktrees keeps only builder worktrees on a branch and strips refs/heads/', () => {
    const text = [
      'worktree /r',
      'HEAD abc',
      'branch refs/heads/main',
      '',
      'worktree /r/.claude/worktrees/agent-1',
      'HEAD def',
      'branch refs/heads/worktree-agent-1',
      '',
      'worktree /r/.claude/worktrees/agent-2',
      'HEAD 123',
      'detached',
      '',
      'worktree /r/.claude/worktrees/agent-3  ',
      'branch refs/heads/refs/heads/x',
    ].join('\n');
    expect(parseBuilderWorktrees(text)).toEqual([
      { path: '/r/.claude/worktrees/agent-1', branch: 'worktree-agent-1' },
      { path: '/r/.claude/worktrees/agent-3', branch: 'refs/heads/x' },
    ]);
    expect(parseBuilderWorktrees('')).toEqual([]);
  });

  it('stalledBuilders reports dirty first with the count, then zero-ahead, else nothing', () => {
    const wts = [
      { path: '/a', branch: 'a' },
      { path: '/b', branch: 'b' },
      { path: '/c', branch: 'c' },
      { path: '/d', branch: 'd' },
    ];
    const out = stalledBuilders(wts, git({ '/a': 3, '/b': 1 }, { '/b': 0, '/c': 0, '/d': 2 }));
    expect(out).toEqual([
      { path: '/a', branch: 'a', reason: '3 uncommitted file(s)' },
      { path: '/b', branch: 'b', reason: '1 uncommitted file(s)' },
      { path: '/c', branch: 'c', reason: '0 commits ahead of main' },
    ]);
  });

  it('stalledBuilders treats exactly one commit ahead and zero dirty as healthy', () => {
    expect(stalledBuilders([{ path: '/a', branch: 'a' }], git({}, { '/a': 1 }))).toEqual([]);
    expect(stalledBuilders([], git({}, {}))).toEqual([]);
  });

  it('formatStalled prints (none) or two-space separated rows', () => {
    expect(formatStalled([])).toBe('(none)');
    expect(formatStalled([{ path: '/p', branch: 'b', reason: 'r' }, { path: '/q', branch: 'c', reason: 's' }])).toBe('b  r  /p\nc  s  /q');
  });
});
