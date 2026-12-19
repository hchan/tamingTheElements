import { describe, expect, it } from 'vitest';
import { healDeletedTests, healable, type HealDeps } from '../../tools/ci/mq-auto-merge-main';

const deps = (o: Partial<HealDeps> = {}, log: string[] = []): HealDeps => ({
  deleted: () => ['tests/repo/a.test.ts'],
  onMain: () => true,
  touchedByBranch: () => false,
  worktreeOf: () => '/wt',
  mergeMain: () => (log.push('merge'), true),
  restore: (_w, p) => (log.push(`restore ${p.join(',')}`), true),
  ...o,
});

describe('mq rc9 auto-heal', () => {
  it('heals when every deleted path is on main and untouched by the branch', () => {
    const log: string[] = [];
    expect(healDeletedTests('b', deps({}, log))).toBe(true);
    expect(log).toEqual(['merge', 'restore tests/repo/a.test.ts']);
  });
  it('refuses a path missing on main, touched by the branch, or no deletions', () => {
    expect(healable(['x'], () => false, () => false)).toBe(false);
    expect(healable(['x'], () => true, () => true)).toBe(false);
    expect(healable([], () => true, () => false)).toBe(false);
  });
  it('does not merge when not healable or without a worktree, and stops when the merge fails', () => {
    const log: string[] = [];
    expect(healDeletedTests('b', deps({ touchedByBranch: () => true }, log))).toBe(false);
    expect(healDeletedTests('b', deps({ worktreeOf: () => undefined }, log))).toBe(false);
    expect(log).toEqual([]);
    expect(healDeletedTests('b', deps({ mergeMain: () => false }, log))).toBe(false);
    expect(log).toEqual([]);
  });
});
