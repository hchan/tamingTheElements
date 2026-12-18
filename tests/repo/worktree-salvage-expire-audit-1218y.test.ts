import { describe, expect, it } from 'vitest';
import { DEFAULT_SALVAGE_DAYS, parseSalvageLine, selectExpired } from '../../tools/dev/worktree-salvage-expire';

const DAY = 86_400_000;

describe('worktree-salvage-expire mutation audit', () => {
  it('uses a strict 14 day default and a strict older-than boundary', () => {
    expect(DEFAULT_SALVAGE_DAYS).toBe(14);
    const now = 100 * DAY;
    const mk = (ref: string, commitMs: number) => ({ ref, commitMs, subject: '' });
    const got = selectExpired(
      [mk('refs/salvage/exact', now - 14 * DAY), mk('refs/salvage/over', now - 14 * DAY - 1), mk('refs/salvage/two', now - 2 * DAY - 1)],
      now,
      14,
    );
    expect(got.map((r) => r.ref)).toEqual(['refs/salvage/over']);
    expect(selectExpired([mk('refs/salvage/two', now - 2 * DAY - 1)], now, 2).map((r) => r.ref)).toEqual(['refs/salvage/two']);
  });

  it('only matches the refs/salvage/ namespace (trailing slash required) and keeps order', () => {
    const now = 1000 * DAY;
    const mk = (ref: string) => ({ ref, commitMs: 0, subject: '' });
    const got = selectExpired([mk('refs/salvage'), mk('refs/salvage/b'), mk('xrefs/salvage/c'), mk('refs/salvage/a')], now, 1);
    expect(got.map((r) => r.ref)).toEqual(['refs/salvage/b', 'refs/salvage/a']);
  });

  it('parses a line: seconds to ms, subject tabs rejoined, blank and non-positive dates are NaN', () => {
    expect(parseSalvageLine('refs/salvage/a\t1700000000\tfix: a\tb')).toEqual({ ref: 'refs/salvage/a', commitMs: 1_700_000_000_000, subject: 'fix: a\tb' });
    expect(parseSalvageLine('refs/salvage/a\t 42 \t').commitMs).toBe(42_000);
    for (const ts of ['0', '-5', '   ', '', 'abc']) expect(parseSalvageLine(`refs/salvage/z\t${ts}\ts`).commitMs, JSON.stringify(ts)).toBeNaN();
    expect(parseSalvageLine('')).toEqual({ ref: '', commitMs: NaN, subject: '' });
    expect(parseSalvageLine('refs/salvage/only')).toEqual({ ref: 'refs/salvage/only', commitMs: NaN, subject: '' });
  });
});
