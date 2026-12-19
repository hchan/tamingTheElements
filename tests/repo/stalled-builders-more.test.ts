import { describe, expect, it } from 'vitest';
import { formatStalled, parseBuilderWorktrees, stalledBuilders, type WtGit } from '../../tools/ci/stalled-builders';

describe('parseBuilderWorktrees details', () => {
  it('returns path and branch with the refs/heads prefix stripped only at the start', () => {
    const p = 'worktree /r/.claude/worktrees/a\nHEAD 1\nbranch refs/heads/feat/refs/heads/x\n';
    expect(parseBuilderWorktrees(p)).toEqual([{ path: '/r/.claude/worktrees/a', branch: 'feat/refs/heads/x' }]);
  });
  it('leaves a branch value without the refs/heads prefix untouched', () => {
    const p = 'worktree /r/.claude/worktrees/a\nbranch feat/refs/heads/x\n';
    expect(parseBuilderWorktrees(p)[0]?.branch).toBe('feat/refs/heads/x');
  });
  it('drops worktrees outside .claude/worktrees even on a branch', () => {
    const p = 'worktree /r/other/worktrees/a\nbranch refs/heads/x\n\nworktree /r/claude/worktrees/b\nbranch refs/heads/y\n';
    expect(parseBuilderWorktrees(p)).toEqual([]);
  });
  it('drops a builder path with no branch line and an empty branch name', () => {
    expect(parseBuilderWorktrees('worktree /r/.claude/worktrees/a\nHEAD 1\ndetached\n')).toEqual([]);
    expect(parseBuilderWorktrees('worktree /r/.claude/worktrees/a\nbranch refs/heads/\n')).toEqual([]);
  });
  it('splits blocks on blank lines that carry whitespace and trims values', () => {
    const p = 'worktree /r/.claude/worktrees/a  \nbranch refs/heads/one \n \t \nworktree /r/.claude/worktrees/b\nbranch refs/heads/two\n';
    expect(parseBuilderWorktrees(p)).toEqual([
      { path: '/r/.claude/worktrees/a', branch: 'one' },
      { path: '/r/.claude/worktrees/b', branch: 'two' },
    ]);
  });
  it('does not leak a path or branch from one block into the next', () => {
    const p = 'worktree /r/.claude/worktrees/a\nbranch refs/heads/one\n\nworktree /r/.claude/worktrees/b\nHEAD 2\ndetached\n';
    expect(parseBuilderWorktrees(p).map((w) => w.branch)).toEqual(['one']);
  });
  it('is empty for empty input', () => {
    expect(parseBuilderWorktrees('')).toEqual([]);
  });
});

describe('stalledBuilders details', () => {
  const wt = (n: string) => ({ path: `/r/.claude/worktrees/${n}`, branch: `wp-${n}` });
  const gitOf = (dirty: Record<string, number>, ahead: Record<string, number>, calls: string[] = []): WtGit => ({
    dirtyCount: (p) => { calls.push(`d:${p}`); return dirty[p] ?? 0; },
    aheadOfMain: (p) => { calls.push(`a:${p}`); return ahead[p] ?? 0; },
  });

  it('reports a single dirty file and does not also report 0 ahead', () => {
    const w = wt('x');
    const rows = stalledBuilders([w], gitOf({ [w.path]: 1 }, {}));
    expect(rows).toEqual([{ ...w, reason: '1 uncommitted file(s)' }]);
  });
  it('does not flag a clean worktree one commit ahead', () => {
    const w = wt('x');
    expect(stalledBuilders([w], gitOf({}, { [w.path]: 1 }))).toEqual([]);
  });
  it('flags a clean worktree 0 ahead with the exact reason and keeps path and branch', () => {
    const w = wt('x');
    expect(stalledBuilders([w], gitOf({}, {}))).toEqual([{ ...w, reason: '0 commits ahead of main' }]);
  });
  it('skips the ahead lookup when dirty and asks about every worktree in order', () => {
    const a = wt('a');
    const b = wt('b');
    const calls: string[] = [];
    stalledBuilders([a, b], gitOf({ [a.path]: 2 }, { [b.path]: 5 }, calls));
    expect(calls).toEqual([`d:${a.path}`, `d:${b.path}`, `a:${b.path}`]);
  });
  it('is empty for no worktrees', () => {
    expect(stalledBuilders([], gitOf({}, {}))).toEqual([]);
  });
});

describe('formatStalled details', () => {
  it('joins rows with newline using two spaces between branch, reason and path', () => {
    const rows = [
      { path: '/p1', branch: 'b1', reason: 'r1' },
      { path: '/p2', branch: 'b2', reason: 'r2' },
    ];
    expect(formatStalled(rows)).toBe('b1  r1  /p1\nb2  r2  /p2');
  });
});
