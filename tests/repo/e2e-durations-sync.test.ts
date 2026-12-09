import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { missingSpecs, syncSrcTests } from '../../tools/ci/e2e-durations';
import { buildTestsIn, listSpecs, type Durations } from '../../tools/ci/touched-specs';

const root = join(process.cwd(), '.scratch/e2e-durations-sync-adds-new-specs/fixture');
mkdirSync(join(root, 'tests/e2e'), { recursive: true });
writeFileSync(join(root, 'tests/e2e/old.spec.ts'), "test('a', () => {});\ntest('b', () => {});\n");
writeFileSync(join(root, 'tests/e2e/new.spec.ts'), "test('c', () => {});\n");
afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

const cur: Durations = { schema: 1, source: 's', sha: 'x', recordedAt: 'r', smoke: { sec: 1, tests: 1 }, specs: { 'old.spec.ts': { sec: 40, tests: 9, srcTests: 1 } } };

describe('e2e-durations --sync-src', () => {
  it('adds specs missing from the file and keeps existing sec/tests', () => {
    const all = listSpecs(root);
    expect(missingSpecs(cur, all)).toEqual(['new.spec.ts']);
    const next = syncSrcTests(cur, buildTestsIn(root), all);
    expect(next.specs['old.spec.ts']).toEqual({ sec: 40, tests: 9, srcTests: 2 });
    expect(next.specs['new.spec.ts']).toEqual({ sec: 40, tests: 1, srcTests: 1 });
  });
});
