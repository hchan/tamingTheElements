import { describe, expect, it } from 'vitest';
import { costOf, globToRegExp, grepFor, missingDurationsWarning, selectSpecs } from '../../tools/ci/touched-specs';
import type { Durations, Rules, SelectOpts } from '../../tools/ci/touched-specs';

const durations: Durations = {
  schema: 1,
  source: 'test',
  sha: 'abc',
  recordedAt: 'never',
  smoke: { sec: 10, tests: 2 },
  specs: { 'a.spec.ts': { sec: 30, tests: 3 }, 'b.spec.ts': { sec: 50, tests: 4 } },
};
const rules: Rules = {
  schema: 1,
  noE2e: ['docs/**'],
  infra: [],
  areas: [{ area: 'ui', globs: ['src/ui/**'], specs: ['a.spec.ts', 'b.spec.ts'] }],
  broadAlways: [],
  broadCapSec: 0,
  budgetSec: 100,
  maxTests: 100,
};
const opts = (over: Partial<SelectOpts> = {}): SelectOpts => ({ budgetSec: 100, maxTests: 100, importers: () => [], testsIn: () => 0, ...over });
const all = ['a.spec.ts', 'b.spec.ts', 'c.spec.ts'];

describe('touched-specs exact values (1218bk)', () => {
  it('costs a known spec from durations and an unknown one by the default estimates', () => {
    expect(costOf('a.spec.ts', durations, opts())).toEqual({ sec: 30, tests: 3 });
    expect(costOf('c.spec.ts', durations, opts({ testsIn: () => 3 }))).toEqual({ sec: 75, tests: 3 });
    expect(costOf('c.spec.ts', durations, opts())).toEqual({ sec: 120, tests: 1 });
    expect(missingDurationsWarning(['a.spec.ts'], durations)).toBe('');
    expect(missingDurationsWarning(['a.spec.ts', 'c.spec.ts', 'd.spec.ts'], durations)).toBe(
      'warning: no e2e-durations.json entry for c.spec.ts, d.spec.ts; using the default estimate (refresh with tools/ci/e2e-durations.ts)\n',
    );
  });

  it('a changed spec runs alone with an exact estimate, an unknown one is reported removed', () => {
    const s = selectSpecs(['tests/e2e/a.spec.ts', 'tests/e2e/gone.spec.ts'], rules, durations, all, opts());
    expect(s).toEqual({
      specs: ['a.spec.ts'], deferred: [], removed: ['gone.spec.ts'], reasons: { 'a.spec.ts': 'changed' }, broad: false, noE2e: false, estSec: 40, estTests: 5,
    });
  });

  it('an area hit packs by budget: the cheapest fits and the rest is deferred with the reason', () => {
    const s = selectSpecs(['src/ui/menu.ts'], rules, durations, all, opts({ budgetSec: 45, maxTests: 100 }));
    expect(s.specs).toEqual(['a.spec.ts']);
    expect(s.deferred).toEqual(['b.spec.ts']);
    expect(s.reasons['b.spec.ts']).toBe('area ui; deferred to nightly (budget)');
    expect(s.estSec).toBe(40);
    expect(s.estTests).toBe(5);
    const tight = selectSpecs(['src/ui/menu.ts'], rules, durations, all, opts({ budgetSec: 1000, maxTests: 6 }));
    expect(tight.specs).toEqual(['a.spec.ts']);
    expect(tight.estTests).toBe(5);
  });

  it('docs-only changes select nothing, and glob and grep helpers are exact', () => {
    expect(selectSpecs(['docs/x.md'], rules, durations, all, opts())).toEqual({
      specs: [], deferred: [], removed: [], reasons: {}, broad: false, noE2e: true, estSec: 0, estTests: 0,
    });
    expect(globToRegExp('src/**/*.ts').test('src/a.ts')).toBe(true);
    expect(globToRegExp('src/**/*.ts').test('src/x/y/a.ts')).toBe(true);
    expect(globToRegExp('src/**/*.ts').test('src/a.tsx')).toBe(false);
    expect(globToRegExp('a/{b,c}.ts').test('a/c.ts')).toBe(true);
    expect(globToRegExp('a/*.ts').test('a/x/y.ts')).toBe(false);
    expect(grepFor([])).toBe('@smoke');
    expect(grepFor(['b.spec.ts', 'a.spec.ts'])).toBe('@smoke|(^| )(a\\.spec\\.ts|b\\.spec\\.ts)( |$)');
  });
});
