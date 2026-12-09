import { describe, expect, it } from 'vitest';
import { type DuplicateGroup, branchSlugs, duplicateSlugGroups, formatGroup } from '../../tools/ci/open-branch-duplicate-slugs';

const known = new Set(['arena-floor-contrast-air-water', 'one', 'two']);

describe('open-branch-duplicate-slugs', () => {
  it('reports two branches sharing a slug (tip subject or added idea path)', () => {
    const g = duplicateSlugGroups([
      { branch: 'worktree-a', tipSubject: 'Fix floor contrast (arena-floor-contrast-air-water)', ideaPaths: [] },
      { branch: 'worktree-b', tipSubject: 'Something else', ideaPaths: ['ideas/done/arena-floor-contrast-air-water.md'] },
      { branch: 'worktree-c', tipSubject: 'Other (two)', ideaPaths: [] },
    ], known);
    expect(g).toEqual([{ slug: 'arena-floor-contrast-air-water', branches: ['worktree-a', 'worktree-b'] }]);
    expect(formatGroup(g[0] as DuplicateGroup)).toBe('duplicate slug arena-floor-contrast-air-water: worktree-a, worktree-b');
  });
  it('does not report a pure stack (the lower branch is covered by the upper one)', () => {
    expect(duplicateSlugGroups([
      { branch: 'worktree-base', tipSubject: 'Do it (one)', ideaPaths: ['ideas/done/one.md'], coveredBy: ['worktree-top'] },
      { branch: 'worktree-top', tipSubject: 'Do it (one)', ideaPaths: ['ideas/done/one.md'] },
    ], known)).toEqual([]);
  });
  it('ignores subject parentheticals with no ideas file, README, and one branch repeating a slug', () => {
    expect(duplicateSlugGroups([
      { branch: 'worktree-a', tipSubject: 'x (file-followups-0425)', ideaPaths: ['ideas/brainstorm/README.md'] },
      { branch: 'worktree-b', tipSubject: 'y (file-followups-0425)', ideaPaths: ['ideas/brainstorm/README.md'] },
    ], known)).toEqual([]);
    expect(branchSlugs({ branch: 'b', tipSubject: 'ok (one)', ideaPaths: ['ideas/done/one.md'] }, known)).toEqual(['one']);
  });
});
