import { describe, expect, it } from 'vitest';
import { stopSummary } from '../../tools/ci/nightly-diagnose-slot';
import type { FailureResult, FixStatus } from '../../tools/ci/nightly-fix-logic-types';

const res = (file: string, outcome: FailureResult['outcome'], reason = 'r'): FailureResult => ({ file, title: `t-${file}`, outcome, rounds: 1, reason });
const st = (results: FailureResult[], blockers: string[] = []): FixStatus => ({ schema: 1, state: 'red-unfixed', sha: 'abc', finishedAt: 'x', pushed: false, results, blockers });

describe('stopSummary', () => {
  it('an undefined status says the loop did not start, with the fix exit and log', () => {
    expect(stopSummary(undefined, '/l.log', 7)).toBe('fix loop did not start (already handled / lock held); fix exit 7; log /l.log');
  });
  it('a missing fix exit prints null', () => {
    expect(stopSummary(undefined, '/l.log')).toContain('fix exit null;');
  });
  it('fixed results are left out of the unfixed list', () => {
    const out = stopSummary(st([res('a.ts', 'fixed'), res('b.ts', 'needs-human', 'why')]), '/l');
    expect(out).toContain('unfixed: b.ts "t-b.ts" (needs-human: why); ');
    expect(out).not.toContain('a.ts');
  });
  it('a reason is cut to 120 chars', () => {
    const out = stopSummary(st([res('b.ts', 'needs-human', 'x'.repeat(200))]), '/l');
    expect(out).toContain(`(needs-human: ${'x'.repeat(120)})`);
    expect(out).not.toContain('x'.repeat(121));
  });
  it('only the first 2 blockers are shown', () => {
    const out = stopSummary(st([], ['b1', 'b2', 'b3']), '/l');
    expect(out).toContain('blockers: b1; b2; ');
    expect(out).not.toContain('b3');
  });
  it('several unfixed results are joined with a comma', () => {
    const out = stopSummary(st([res('a.ts', 'needs-human'), res('b.ts', 'needs-human')]), '/l');
    expect(out).toContain('(needs-human: r), b.ts');
  });
  it('no unfixed results and no blockers gives just state and log', () => {
    expect(stopSummary(st([res('a.ts', 'fixed')]), '/l')).toBe('state red-unfixed; log /l');
  });
});
