import { describe, expect, it } from 'vitest';
import { DEFAULT_MAX, parseArgs, parseWorktreeList, underPath } from '../../tools/dev/worktree-prune-parse';
import { DEFAULT_MIN_AGE_MIN } from '../../tools/dev/worktree-classify';
import { DEFAULT_SALVAGE_DAYS } from '../../tools/dev/worktree-salvage-expire';

describe('worktree-prune-parse exact values', () => {
  it('parseWorktreeList fills defaults for a plain entry', () => {
    expect(parseWorktreeList('worktree /a\nHEAD 1\nbranch refs/heads/feat/x\n')).toEqual([
      { path: '/a', branch: 'feat/x', locked: false, lockReason: '', prunable: false, bare: false, detached: false },
    ]);
  });

  it('parseWorktreeList handles bare lock/prunable words and reasons', () => {
    const l = parseWorktreeList('worktree /a\nlocked\n\nworktree /b\nlocked why now\n\nworktree /c\nprunable\n\nworktree /d\nprunable gone\n');
    expect(l[0]).toMatchObject({ locked: true, lockReason: '' });
    expect(l[1]).toMatchObject({ locked: true, lockReason: 'why now' });
    expect(l[2]).toMatchObject({ prunable: true, locked: false });
    expect(l[3]).toMatchObject({ prunable: true });
    expect(l.map((e) => e.path)).toEqual(['/a', '/b', '/c', '/d']);
  });

  it('parseWorktreeList does not treat prefix words as flags and skips junk blocks', () => {
    const l = parseWorktreeList('junk\nline\n\nworktree /a\nlockedx\nbarely\ndetachedx\nprunablex\n\n   \n\nworktree /b\nbare\ndetached\n');
    expect(l).toHaveLength(2);
    expect(l[0]).toMatchObject({ path: '/a', locked: false, bare: false, detached: false, prunable: false });
    expect(l[1]).toMatchObject({ path: '/b', bare: true, detached: true, branch: null });
  });

  it('parseWorktreeList only strips a leading refs/heads/', () => {
    expect(parseWorktreeList('worktree /a\nbranch refs/heads/refs/heads/x\n')[0]?.branch).toBe('refs/heads/x');
    expect(parseWorktreeList('worktree /a\nbranch other/refs/heads/x\n')[0]?.branch).toBe('other/refs/heads/x');
  });

  it('parseArgs defaults', () => {
    expect(DEFAULT_MAX).toBe(25);
    expect(parseArgs([])).toEqual({ apply: false, minAge: DEFAULT_MIN_AGE_MIN, max: 25, salvage: false, classes: false });
  });

  it('parseArgs sets each boolean flag alone', () => {
    expect(parseArgs(['--apply'])).toMatchObject({ apply: true, salvage: false, classes: false });
    expect(parseArgs(['--salvage'])).toMatchObject({ apply: false, salvage: true, classes: false });
    expect(parseArgs(['--classes'])).toMatchObject({ apply: false, salvage: false, classes: true });
  });

  it('parseArgs numbers: --min-age and --max accept ints and decimals, zero included', () => {
    expect(parseArgs(['--min-age', '0']).minAge).toBe(0);
    expect(parseArgs(['--min-age', '2.5']).minAge).toBe(2.5);
    expect(parseArgs(['--max', '7']).max).toBe(7);
    expect(parseArgs(['--max', '7']).minAge).toBe(DEFAULT_MIN_AGE_MIN);
  });

  it('parseArgs rejects bad numbers with the flag name', () => {
    expect(() => parseArgs(['--min-age'])).toThrow('--min-age needs a number >= 0');
    expect(() => parseArgs(['--max', '-1'])).toThrow('--max needs a number >= 0');
    expect(() => parseArgs(['--max', '1.'])).toThrow('--max needs a number >= 0');
    expect(() => parseArgs(['--max', 'abc'])).toThrow('--max needs a number >= 0');
    expect(() => parseArgs(['--expire-salvage', '5x'])).toThrow('--expire-salvage needs a number >= 0');
  });

  it('parseArgs --expire-salvage with and without a value', () => {
    expect(parseArgs(['--expire-salvage']).expireSalvage).toBe(DEFAULT_SALVAGE_DAYS);
    expect(parseArgs(['--expire-salvage', '--apply'])).toMatchObject({ expireSalvage: DEFAULT_SALVAGE_DAYS, apply: true });
    expect(parseArgs(['--expire-salvage', '3', '--apply'])).toMatchObject({ expireSalvage: 3, apply: true });
    expect(parseArgs([]).expireSalvage).toBeUndefined();
  });

  it('parseArgs rejects unknown arguments by name', () => {
    expect(() => parseArgs(['--nope'])).toThrow('Unknown argument: --nope');
    expect(() => parseArgs(['stray'])).toThrow('Unknown argument: stray');
  });

  it('underPath matches whole paths only', () => {
    expect(underPath('/r/w1', '/r/w1')).toBe(true);
    expect(underPath('/r/w1/sub', '/r/w1')).toBe(true);
    expect(underPath('/r/w1 x', '/r/w1')).toBe(true);
    expect(underPath('/r/w1\nx', '/r/w1')).toBe(true);
    expect(underPath('/r/w1: err', '/r/w1')).toBe(true);
    expect(underPath('/r/w10', '/r/w1')).toBe(false);
    expect(underPath('/r/w1-x', '/r/w1')).toBe(false);
    expect(underPath('none', '/r/w1')).toBe(false);
    expect(underPath('/r/w10 and /r/w1', '/r/w1')).toBe(true);
    expect(underPath('/r/w10 and /r/w1x', '/r/w1')).toBe(false);
    // overlapping occurrences: the search resumes one char after the previous hit
    expect(underPath('aaa ', 'aa')).toBe(true);
  });
});
