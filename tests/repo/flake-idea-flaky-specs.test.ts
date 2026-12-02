import { describe, expect, it } from 'vitest';
import { flakySpecs, realRedSpecs, type Night, type Nights } from '../../tools/ci/flake-idea';

const n = (date: string, passes: number, runs = 20): Night => ({ date, runs, passes });
const three = (passes: number): Night[] => [n('d1', passes), n('d2', passes), n('d3', passes)];

describe('flakySpecs', () => {
  it('flags a spec under 90% on each of its last 3 nights, returning those nights', () => {
    const nights: Nights = { 'a.spec.ts': three(17) };
    expect(flakySpecs(nights)).toEqual([{ spec: 'a.spec.ts', last: three(17) }]);
  });

  it('a spec that failed on some runs then passed on others is flaky', () => {
    expect(flakySpecs({ 'a.spec.ts': three(10) }).map((r) => r.spec)).toEqual(['a.spec.ts']);
  });

  it('a spec that failed every run is a real red, not flaky', () => {
    expect(flakySpecs({ 'red.spec.ts': three(0) })).toEqual([]);
  });

  it('lists all-fail specs as real reds, not flaky ones', () => {
    const nights: Nights = { 'red.spec.ts': three(0), 'flaky.spec.ts': three(10) };
    expect(realRedSpecs(nights)).toEqual(['red.spec.ts']);
  });

  it('excludes passed-only specs and the 90% boundary', () => {
    expect(flakySpecs({ 'ok.spec.ts': three(20), 'edge.spec.ts': three(18) })).toEqual([]);
  });

  it('excludes a spec with fewer than 3 nights, a clean night in the window, or a zero-runs night', () => {
    const nights: Nights = {
      'short.spec.ts': [n('d1', 10), n('d2', 10)],
      'clean.spec.ts': [n('d1', 10), n('d2', 20), n('d3', 10)],
      'zero-runs.spec.ts': [n('d1', 0, 0), n('d2', 10), n('d3', 10)],
    };
    expect(flakySpecs(nights)).toEqual([]);
  });

  it('only the last 3 nights count', () => {
    const nights: Nights = { 'a.spec.ts': [n('d0', 20), n('d1', 10), n('d2', 10), n('d3', 10)] };
    expect(flakySpecs(nights)[0]?.last.map((x) => x.date)).toEqual(['d1', 'd2', 'd3']);
    const recovered: Nights = { 'a.spec.ts': [n('d1', 10), n('d2', 10), n('d3', 20)] };
    expect(flakySpecs(recovered)).toEqual([]);
  });

  it('returns nothing for empty input', () => {
    expect(flakySpecs({})).toEqual([]);
  });

  it('sorts by spec name regardless of insertion order', () => {
    const nights: Nights = { 'c.spec.ts': three(10), 'a.spec.ts': three(10), 'b.spec.ts': three(10) };
    expect(flakySpecs(nights).map((r) => r.spec)).toEqual(['a.spec.ts', 'b.spec.ts', 'c.spec.ts']);
  });
});
