import { describe, expect, it } from 'vitest';
import { DEFAULT_MAX, parseArgs, parseWorktreeList, underPath } from '../../tools/dev/worktree-prune-parse';

describe('worktree-prune-parse mutation audit', () => {
  it('pins list parsing details: branch prefix, lock reason slice, exact flag words, skipped junk blocks', () => {
    const text = [
      'junk line', 'HEAD zzz', '',
      'worktree /a', 'branch refs/heads/feat/x', 'locked', '',
      'worktree /b', 'branch refs/remotes/o/y', 'locked why now', 'prunable', '',
      'worktree /c', 'lockedfoo', 'prunablefoo', 'bareish', 'detachedx', '',
    ].join('\n');
    const l = parseWorktreeList(text);
    expect(l.map((e) => e.path)).toEqual(['/a', '/b', '/c']);
    expect(l[0]).toEqual({ path: '/a', branch: 'feat/x', locked: true, lockReason: '', prunable: false, bare: false, detached: false });
    expect(l[1]).toEqual({ path: '/b', branch: 'refs/remotes/o/y', locked: true, lockReason: 'why now', prunable: true, bare: false, detached: false });
    expect(parseWorktreeList('worktree /d\nbranch refs/remotes/refs/heads/z')[0]?.branch).toBe('refs/remotes/refs/heads/z');
    expect(l[2]).toEqual({ path: '/c', branch: null, locked: false, lockReason: '', prunable: false, bare: false, detached: false });
  });

  it('pins arg defaults and number grammar', () => {
    expect(parseArgs([])).toEqual({ apply: false, minAge: 120, max: 25, salvage: false, classes: false });
    expect(DEFAULT_MAX).toBe(25);
    expect(parseArgs(['--max', '0']).max).toBe(0);
    for (const bad of ['5.', '.5', '-0', '1 ', 'NaN']) expect(() => parseArgs(['--max', bad]), bad).toThrow(/--max needs a number/);
    expect(() => parseArgs(['--min-age', '9', '--min-age'])).toThrow(/--min-age needs a number/);
  });

  it('expire-salvage consumes only a non-flag value and defaults to 14 otherwise', () => {
    expect(parseArgs(['--expire-salvage']).expireSalvage).toBe(14);
    const r = parseArgs(['--expire-salvage', '2.5', '--apply']);
    expect(r.expireSalvage).toBe(2.5);
    expect(r.apply).toBe(true);
    const s = parseArgs(['--expire-salvage', '--classes']);
    expect(s.expireSalvage).toBe(14);
    expect(s.classes).toBe(true);
    expect(() => parseArgs(['--expire-salvage', 'abc'])).toThrow(/--expire-salvage needs a number/);
  });

  it('underPath finds a later whole-path hit after a partial one and honours each terminator', () => {
    expect(underPath('/a/bc /a/b', '/a/b')).toBe(true);
    expect(underPath('/a/bc /a/bd', '/a/b')).toBe(false);
    expect(underPath('/a/b\t', '/a/b')).toBe(false);
    expect(underPath('/a/b-x', '/a/b')).toBe(false);
    expect(underPath('/a/b/sub', '/a/b')).toBe(true);
    expect(underPath('xaaa', 'aa')).toBe(true);
  });
});
