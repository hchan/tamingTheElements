import { describe, expect, it } from 'vitest';
import { fromNightly, fromNightlySkip } from '../../tools/ci/pc-run';
import type { NightlyStatus } from '../../tools/ci/nightly-status';

const AT = '2026-12-05T00:00:03.000Z';
const prev = (o: Partial<NightlyStatus> = {}): NightlyStatus =>
  ({ schema: 1, state: 'pass', sha: 'abcdef1234567890', rawId: 'n1', startedAt: '2026-12-04T00:00:00Z', finishedAt: '2026-12-04T03:00:00Z', exit: 0, ranOn: 'pc', failed: [], flaky: [], unrecorded: [], reason: '', ...o });

describe('fromNightlySkip', () => {
  it('takes runId from `at` date and the short sha, not from prev.rawId', () => {
    expect(fromNightlySkip(prev(), AT).runId).toBe('skip-2026-12-05-abcdef1');
  });
  it('takes finishedAt from `at`, not from prev.finishedAt', () => {
    expect(fromNightlySkip(prev(), AT).finishedAt).toBe(AT);
  });
  it('marks skipped and forces next none, even for a red previous night', () => {
    const red = prev({ state: 'red', exit: 1, failed: [{ file: 'e2e/x.spec.ts', title: 't', line: 7 }] });
    const r = fromNightlySkip(red, AT);
    expect(r.skipped).toBe(true);
    expect(r.next).toBe('none');
    expect(fromNightly(red).next).toBe('fix');
  });
  it('keeps the previous verdict, code, failing, sha and tier', () => {
    const red = prev({ state: 'red', exit: 1, tier: 'rest', failed: [{ file: 'e2e/x.spec.ts', title: 't', line: 7 }] });
    const r = fromNightlySkip(red, AT);
    expect(r.verdict).toBe('red');
    expect(r.code).toBe(1);
    expect(r.failing).toEqual(['e2e/x.spec.ts:7']);
    expect(r.sha).toBe('abcdef1234567890');
    expect(r.suspect).toEqual({ from: null, to: 'abcdef1234567890', count: 1 });
    expect(r.tier).toBe('rest');
    expect(r.kind).toBe('e2e-nightly');
    expect(r.machine).toBe('pc');
  });
  it('a passing previous night stays ok with no failing', () => {
    const r = fromNightlySkip(prev(), AT);
    expect(r.verdict).toBe('ok');
    expect(r.code).toBe(0);
    expect(r.failing).toEqual([]);
    expect(r.tier).toBe('full');
  });
});
