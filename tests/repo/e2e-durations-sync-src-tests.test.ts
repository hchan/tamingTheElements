import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { syncSrcTests } from '../../tools/ci/e2e-durations';
import { buildTestsIn, type Durations } from '../../tools/ci/touched-specs';

const root = join(process.cwd(), '.scratch/e2e-durations-sync-src-tests-test/fx');
const body = (n: number): string => Array.from({ length: n }, (_, i) => `  test('t${String(i)}', () => {});\n`).join('');

const base = (): Durations => ({
  schema: 1,
  source: 's',
  sha: 'abc',
  recordedAt: '2026-01-01T00:00:00.000Z',
  smoke: { sec: 4, tests: 2 },
  specs: {
    'a.spec.ts': { sec: 10, tests: 5, srcTests: 1 },
    'b.spec.ts': { sec: 20, tests: 7, upperBound: true },
    'gone.spec.ts': { sec: 3, tests: 1, srcTests: 1 },
  },
});

describe('syncSrcTests', () => {
  beforeAll(() => {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(join(root, 'tests/e2e'), { recursive: true });
    writeFileSync(join(root, 'tests/e2e/a.spec.ts'), body(3));
    writeFileSync(join(root, 'tests/e2e/b.spec.ts'), body(2));
    writeFileSync(join(root, 'tests/e2e/new.spec.ts'), body(4));
  });
  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('re-stamps srcTests and keeps sec, tests, upperBound and metadata', () => {
    const d = base();
    const out = syncSrcTests(d, buildTestsIn(root));
    expect(out.specs['a.spec.ts']).toEqual({ sec: 10, tests: 5, srcTests: 3 });
    expect(out.specs['b.spec.ts']).toEqual({ sec: 20, tests: 7, srcTests: 2, upperBound: true });
    expect({ ...out, specs: 0 }).toEqual({ ...d, specs: 0 });
  });

  it('does not mutate its input', () => {
    const d = base();
    syncSrcTests(d, buildTestsIn(root));
    expect(d).toEqual(base());
  });

  it('a malformed durations object throws instead of resetting to empty', () => {
    const bad = { ...base(), specs: undefined } as unknown as Durations;
    expect(() => syncSrcTests(bad, buildTestsIn(root))).toThrow();
  });

  // Not a silent skip: the specs to run come from the disk listing, never from the durations file.
  // Guards: tools/ci/e2e-nightly-set.ts:98 (loadInputs lists tests/e2e), :87 (restFiles) and :44 (secOf falls back to
  // DEFAULT_SPEC_SEC); tools/ci/touched-specs.ts:118 (costOf estimates unknown specs); tests/repo/touched-specs.test.ts:255
  // (a gone spec in the file, or more than 10 missing ones, fails the repo test). So --sync-src only re-stamps srcTests.
  it('characterisation: a removed spec stays with srcTests 0, a new spec on disk is not added', () => {
    const out = syncSrcTests(base(), buildTestsIn(root));
    expect(out.specs['gone.spec.ts']?.srcTests).toBe(0);
    expect(out.specs['new.spec.ts']).toBeUndefined();
  });
});
