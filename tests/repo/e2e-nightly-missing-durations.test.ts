import { describe, expect, it } from 'vitest';
import { DEFAULT_SPEC_SEC, missingDurations, missingDurationsWarning } from '../../tools/ci/e2e-nightly-set';

const d = { specs: { 'a.spec.ts': { sec: 5 } } };

describe('missingDurations', () => {
  it('known spec is not missing', () => {
    expect(missingDurations(d, ['a.spec.ts'])).toEqual([]);
  });
  it('unknown spec is missing', () => {
    expect(missingDurations(d, ['b.spec.ts'])).toEqual(['b.spec.ts']);
  });
  it('matches by basename, keeps the original path of a missing one', () => {
    expect(missingDurations(d, ['tests/e2e/a.spec.ts', 'tests/e2e/b.spec.ts'])).toEqual(['tests/e2e/b.spec.ts']);
  });
  it('empty list gives empty', () => {
    expect(missingDurations(d, [])).toEqual([]);
  });
});

describe('missingDurationsWarning', () => {
  it('is empty when nothing is missing, including for an empty list', () => {
    expect(missingDurationsWarning(d, [])).toBe('');
    expect(missingDurationsWarning(d, ['tests/e2e/a.spec.ts'])).toBe('');
  });
  it('pins the warning text', () => {
    expect(missingDurationsWarning(d, ['x.spec.ts', 'tests/e2e/y.spec.ts'])).toBe(
      `warning: no e2e-durations.json entry for x.spec.ts, tests/e2e/y.spec.ts; assuming ${String(DEFAULT_SPEC_SEC)} s each (refresh with tools/ci/e2e-durations.ts)\n`,
    );
  });
});
