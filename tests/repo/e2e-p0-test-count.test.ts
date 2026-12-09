import { describe, expect, it } from 'vitest';
import { testCount } from '../../tools/ci/e2e-p0';
import type { Durations } from '../../tools/ci/touched-specs';

const d: Durations = {
  schema: 1,
  source: 'test',
  sha: 'x',
  recordedAt: '2026-12-01',
  smoke: { sec: 10, tests: 4 },
  specs: {
    'a.spec.ts': { sec: 5, tests: 3 },
    'b.spec.ts': { sec: 7, tests: 6 },
  },
};

describe('testCount (tools/ci/e2e-p0.ts)', () => {
  it('counts only the smoke tests for an empty file list', () => {
    expect(testCount([], d)).toBe(4);
  });
  it('adds a known file to the smoke tests', () => {
    expect(testCount(['a.spec.ts'], d)).toBe(7);
  });
  it('counts a file missing from durations as 0', () => {
    expect(testCount(['nope.spec.ts'], d)).toBe(4);
  });
  it('sums two files plus the smoke tests once', () => {
    expect(testCount(['a.spec.ts', 'b.spec.ts'], d)).toBe(13);
  });
});
