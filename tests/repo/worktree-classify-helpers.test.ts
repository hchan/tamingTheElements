import { describe, expect, it } from 'vitest';
import { firstReflogEntryMs, totalsByClass, type Verdict } from '../../tools/dev/worktree-classify';

const line = (epoch: number, what: string): string => `0 1 A <a@b> ${String(epoch)} +0000\t${what}`;

describe('firstReflogEntryMs', () => {
  it('returns the oldest entry of a two-line log', () => {
    const text = `${line(1000, 'branch: Created')}\n${line(2000, 'commit: x')}\n`;
    expect(firstReflogEntryMs(text)).toBe(1_000_000);
  });
  it('returns null for an empty log', () => {
    expect(firstReflogEntryMs('')).toBeNull();
  });
  it('skips leading blank lines', () => {
    const text = `\n  \n${line(1000, 'branch: Created')}\n${line(2000, 'commit: x')}\n`;
    expect(firstReflogEntryMs(text)).toBe(1_000_000);
  });
  it('returns null for a garbage first line even when later lines are valid', () => {
    expect(firstReflogEntryMs(`garbage\n${line(2000, 'commit: x')}\n`)).toBeNull();
  });
});

const verdict = (cls: string, action: 'keep' | 'remove'): Verdict => ({ cls, action }) as unknown as Verdict;

describe('totalsByClass', () => {
  it('sums n, gib and removable per class, counting removable only for action remove', () => {
    const t = totalsByClass([
      { verdict: verdict('M1', 'remove'), gib: 1.5 },
      { verdict: verdict('M1', 'keep'), gib: 0.5 },
      { verdict: verdict('M1', 'remove'), gib: 2 },
      { verdict: verdict('U0', 'keep'), gib: 3 },
    ]);
    expect(t).toEqual({
      M1: { n: 3, gib: 4, removable: 2 },
      U0: { n: 1, gib: 3, removable: 0 },
    });
  });
  it('returns an empty object for no rows', () => {
    expect(totalsByClass([])).toEqual({});
  });
});
