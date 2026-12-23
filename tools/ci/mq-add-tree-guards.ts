/** Fast whole-tree guard tests that a changed test file can break without touching them. */
export const TREE_GUARD_TESTS = ['tests/repo/no-tmpdir-in-tests.test.ts', 'tests/repo/no-low-test-timeouts.test.ts', 'tests/repo/test-timeout-floor.test.ts'];

/** Whole-tree guards a changed non-test source file (file size cap, host and trailer literals) can break. */
export const SOURCE_GUARD_TESTS = ['tests/repo/file-size.test.ts', 'tests/repo/no-host-literals.test.ts'];

const isTest = (f: string): boolean => /\.test\.ts$/.test(f) || f.startsWith('tests/');
const isSource = (f: string): boolean => !isTest(f) && /^(tools|src|scripts)\/.*\.(ts|tsx|mjs|sh)$/.test(f);

/** The tree guards to run: the test guards when any changed path is a test file or under tests/, plus the source guards when a non-test .ts/.tsx/.mjs/.sh file under tools/, src/ or scripts/ changed. `exists` filters to guards present in the tree. */
export function treeGuardTests(changed: string[], exists: (f: string) => boolean = () => true): string[] {
  const list = [...(changed.some(isTest) ? TREE_GUARD_TESTS : []), ...(changed.some(isSource) ? SOURCE_GUARD_TESTS : [])];
  return list.filter(exists);
}
