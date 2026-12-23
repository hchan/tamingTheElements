import { describe, expect, it } from 'vitest';
import { SOURCE_GUARD_TESTS, TREE_GUARD_TESTS, treeGuardTests } from '../../tools/ci/mq-add-tree-guards';

describe('treeGuardTests', () => {
  it('a tools/ci source change yields the file-size and host-literal guards', () => {
    expect(treeGuardTests(['tools/ci/pool-check.ts'])).toEqual(SOURCE_GUARD_TESTS);
    expect(SOURCE_GUARD_TESTS).toEqual(['tests/repo/file-size.test.ts', 'tests/repo/no-host-literals.test.ts']);
    expect(treeGuardTests(['src/game/a.tsx'])).toEqual(SOURCE_GUARD_TESTS);
    expect(treeGuardTests(['scripts/x.sh'])).toEqual(SOURCE_GUARD_TESTS);
  });
  it('a docs-only change yields none', () => {
    expect(treeGuardTests(['docs/a.md', 'ideas/done/x.md', 'tools/ci/known-red.json'])).toEqual([]);
  });
  it('a test change keeps the old list', () => {
    expect(treeGuardTests(['tests/repo/a.test.ts'])).toEqual(TREE_GUARD_TESTS);
  });
  it('a test plus source change yields both, filtered by exists', () => {
    expect(treeGuardTests(['tests/repo/a.test.ts', 'tools/ci/a.ts'])).toHaveLength(5);
    expect(treeGuardTests(['tools/ci/a.ts'], (f) => f.includes('file-size'))).toEqual(['tests/repo/file-size.test.ts']);
  });
});
