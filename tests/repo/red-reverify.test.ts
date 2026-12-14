import { describe, expect, it } from 'vitest';
import type { EvidenceRow } from '../../tools/ci/evidence';
import { reverifyPlan, type ReverifyInput } from '../../tools/ci/red-reverify';

const B = 'b'.repeat(40);
const S = 's'.repeat(40);
const base: ReverifyInput = {
  nightly: { state: 'red', sha: B, unrecorded: [{ file: 'tests/e2e/b.spec.ts' }, { file: 'tests/e2e/a.spec.ts' }, { file: 'tests/e2e/b.spec.ts' }] },
  lastGreenSha: S, bIsAncestorOfS: true, sOnMain: true, sAheadOfOrigin: true, evidence: [], localMinutes: 12 * 60,
};
const row = (o: Partial<EvidenceRow>): EvidenceRow => ({ sha: S, tree: 't', check: 'e2e-specs', verdict: 'ok', coverage: 'partial', ranOn: 'pc', at: 'x', logRef: 'l', reverifyOf: B, ...o });
const reason = (o: Partial<ReverifyInput>): string => {
  const p = reverifyPlan({ ...base, ...o });
  return p.run ? 'RUN' : p.reason;
};

describe('reverifyPlan', () => {
  it('runs with sorted unique spec files', () => {
    expect(reverifyPlan(base)).toEqual({ run: true, S, B, specs: ['tests/e2e/a.spec.ts', 'tests/e2e/b.spec.ts'] });
  });
  it.each<[string, Partial<ReverifyInput>, string]>([
    ['no nightly', { nightly: undefined }, 'no nightly'],
    ['nightly pass', { nightly: { state: 'pass', sha: B, unrecorded: [] } }, 'not red'],
    ['no unrecorded', { nightly: { state: 'red', sha: B, unrecorded: [] } }, 'no unrecorded'],
    ['no green', { lastGreenSha: null }, 'no lastGreenSha'],
    ['B not ancestor', { bIsAncestorOfS: false }, 'not an ancestor'],
    ['S not on main', { sOnMain: false }, 'not on main'],
    ['S not ahead', { sAheadOfOrigin: false }, 'not ahead of origin'],
  ])('skips: %s', (_n, o, frag) => {
    expect(reason(o)).toContain(frag);
  });
  it('dedupes against a conclusive row, but retries after not-run', () => {
    expect(reason({ evidence: [row({})] })).toContain('already re-verified');
    expect(reason({ evidence: [row({ verdict: 'red' })] })).toContain('already re-verified');
    expect(reason({ evidence: [row({ verdict: 'not-run' })] })).toBe('RUN');
    expect(reason({ evidence: [row({ reverifyOf: 'c'.repeat(40) })] })).toBe('RUN');
    expect(reason({ evidence: [row({ sha: 'd'.repeat(40) })] })).toBe('RUN');
  });
  it('honours the quiet window unless deadline', () => {
    expect(reason({ localMinutes: 6 * 60 + 59 })).toContain('outside');
    expect(reason({ localMinutes: 7 * 60 })).toBe('RUN');
    expect(reason({ localMinutes: 22 * 60 + 29 })).toBe('RUN');
    expect(reason({ localMinutes: 22 * 60 + 30 })).toContain('outside');
    expect(reason({ localMinutes: 2 * 60, deadline: true })).toBe('RUN');
  });
  it('caps at 20 spec files', () => {
    const mk = (n: number): ReverifyInput['nightly'] => ({ state: 'red', sha: B, unrecorded: Array.from({ length: n }, (_, i) => ({ file: `s${String(i)}.spec.ts` })) });
    expect(reason({ nightly: mk(20) })).toBe('RUN');
    expect(reason({ nightly: mk(21) })).toContain('exceed the cap');
  });
});
