import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SRC_TESTS_FIX, srcTestsStaleLines } from '../../tools/ci/builder-result';
import { buildTestsIn } from '../../tools/ci/touched-specs';

const root = resolve('.scratch/e2e-srctests-stale-detect-early/fixture');
const dur = (n: number) => ({ schema: 1 as const, source: 't', sha: 's', recordedAt: 'r', smoke: { sec: 1, tests: 1 }, specs: { 'a.spec.ts': { sec: 1, tests: 1, srcTests: n } } });

beforeAll(() => {
  rmSync(root, { recursive: true, force: true });
  mkdirSync(join(root, 'tests/e2e'), { recursive: true });
  writeFileSync(join(root, 'tests/e2e/a.spec.ts'), "test('x', () => {});\ntest('y', () => {});\n");
});
afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('srcTestsStaleLines', () => {
  it('flags a stale count when a spec is in the diff, naming the spec and the fix command', () => {
    const lines = srcTestsStaleLines(['tests/e2e/a.spec.ts'], dur(1), buildTestsIn(root));
    expect(lines[0]).toContain('a.spec.ts recorded 1, tree has 2');
    expect(lines.join('\n')).toContain(SRC_TESTS_FIX);
  });
  it('passes an up-to-date count', () => {
    expect(srcTestsStaleLines(['tests/e2e/a.spec.ts'], dur(2), buildTestsIn(root))).toEqual([]);
  });
  it('does not check when the diff has no spec change', () => {
    expect(srcTestsStaleLines(['src/core/x.ts', 'tests/e2e/helpers.ts'], dur(1), buildTestsIn(root))).toEqual([]);
  });
});
