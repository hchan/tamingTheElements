import { describe, expect, it } from 'vitest';
import { DEFAULT_MAX, parseArgs, parseWorktreeList, underPath } from '../../tools/dev/worktree-prune-parse';
import * as prune from '../../tools/dev/worktree-prune';

describe('worktree-prune-parse', () => {
  it('parses porcelain entries with flags', () => {
    const text = [
      'worktree /r', 'HEAD abc', 'branch refs/heads/main', '',
      'worktree /r/w1', 'HEAD def', 'branch refs/heads/feat', 'locked claude agent pid 42', '',
      'worktree /r/w2', 'HEAD 123', 'detached', 'prunable gitdir gone', '',
      'worktree /r/bare', 'bare', '',
    ].join('\n');
    const l = parseWorktreeList(text);
    expect(l.map((e) => e.path)).toEqual(['/r', '/r/w1', '/r/w2', '/r/bare']);
    expect(l[0]?.branch).toBe('main');
    expect(l[1]).toMatchObject({ branch: 'feat', locked: true, lockReason: 'claude agent pid 42' });
    expect(l[2]).toMatchObject({ detached: true, prunable: true, branch: null });
    expect(l[3]?.bare).toBe(true);
    expect(parseWorktreeList('')).toEqual([]);
  });

  it('parses flags and rejects bad input', () => {
    const d = parseArgs([]);
    expect(d).toMatchObject({ apply: false, salvage: false, classes: false, max: DEFAULT_MAX });
    expect(d.expireSalvage).toBeUndefined();
    expect(parseArgs(['--apply', '--salvage', '--classes', '--max', '3', '--min-age', '7'])).toMatchObject({ apply: true, salvage: true, classes: true, max: 3, minAge: 7 });
    expect(parseArgs(['--expire-salvage', '5']).expireSalvage).toBe(5);
    expect(parseArgs(['--min-age', '7.5']).minAge).toBe(7.5);
    for (const a of [['--min-age', ''], ['--min-age', ' '], ['--max', '0x10'], ['--expire-salvage', '1e3']]) expect(() => parseArgs(a), a.join(' ')).toThrow(/needs a number >= 0/);
    expect(parseArgs(['--expire-salvage', '--apply']).expireSalvage).toBe(14);
    expect(() => parseArgs(['--max'])).toThrow(/--max needs a number/);
    expect(() => parseArgs(['--min-age', '-1'])).toThrow(/>= 0/);
    expect(() => parseArgs(['--bogus'])).toThrow(/Unknown argument/);
  });

  it('matches whole paths only', () => {
    expect(underPath('n/a/b\nn/a/bc\n', '/a/b')).toBe(true);
    expect(underPath('x/a/bc', '/a/b')).toBe(false);
    expect(underPath('cmd /a/b/sub', '/a/b')).toBe(true);
    expect(underPath('/a/b:1', '/a/b')).toBe(true);
    expect(underPath('/a/b', '/a/b')).toBe(true);
    expect(underPath('', '/a/b')).toBe(false);
  });

  it('is re-exported by worktree-prune', () => {
    expect(prune.parseArgs).toBe(parseArgs);
    expect(prune.parseWorktreeList).toBe(parseWorktreeList);
    expect(prune.DEFAULT_MAX).toBe(DEFAULT_MAX);
  });
});
