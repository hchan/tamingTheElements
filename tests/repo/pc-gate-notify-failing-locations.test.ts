import { describe, expect, it } from 'vitest';
import { failingLocations } from '../../tools/ci/pc-gate-notify';
import { EMPTY_STATUS, type FailureInfo } from '../../tools/ci/pc-gate-logic';

const failure = (detail: string[]): FailureInfo => ({ detail, tail: [], cause: null, stage: 'test', exitCode: 1, rawId: null });
const status = (detail: string[] | null, failing: string[] | null) => ({
  ...EMPTY_STATUS,
  state: 'red' as const,
  failure: detail ? failure(detail) : null,
  e2e: failing ? { code: 1, failing } : null,
});

describe('failingLocations', () => {
  it('returns null for empty e2e and failure input', () => {
    expect(failingLocations(status(null, null))).toBeNull();
    expect(failingLocations(status([], []))).toBeNull();
  });
  it('returns a single location plain', () => {
    expect(failingLocations(status(['FAIL tests/x.test.ts:12:3 > a'], null))).toBe('tests/x.test.ts:12');
    expect(failingLocations(status(null, ['e2e/a.spec.ts:5']))).toBe('e2e/a.spec.ts:5');
  });
  it('three distinct locations give first (+2)', () => {
    const d = ['FAIL tests/a.test.ts:1', 'tests/b.test.ts:2 boom', 'src/c.ts:3:4 error'];
    expect(failingLocations(status(d, null))).toBe('tests/a.test.ts:1 (+2)');
  });
  it('counts duplicates across e2e.failing and failure.detail once', () => {
    expect(failingLocations(status(['FAIL e2e/a.spec.ts:5 > x', 'tests/b.test.ts:2'], ['e2e/a.spec.ts:5']))).toBe('e2e/a.spec.ts:5 (+1)');
    expect(failingLocations(status(['tests/b.test.ts:2', 'tests/b.test.ts:2 again'], null))).toBe('tests/b.test.ts:2');
  });
  it('ignores detail lines without a file:line', () => {
    expect(failingLocations(status(['FAIL test 177.3 s', 'Error: boom'], null))).toBeNull();
    expect(failingLocations(status(['FAIL test 177.3 s', 'tests/y.test.ts:7 boom'], null))).toBe('tests/y.test.ts:7');
  });
});
