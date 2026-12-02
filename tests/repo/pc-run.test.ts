import { describe, expect, it } from 'vitest';
import { EMPTY_STATUS } from '../../tools/ci/pc-gate-logic';
import type { StoredStatus } from '../../tools/ci/pc-gate';
import { fromGate, fromNightly, FAILING_MAX } from '../../tools/ci/pc-run';
import type { NightlyStatus } from '../../tools/ci/nightly-status';

const base = { ...EMPTY_STATUS, rawId: 'r1', jobId: 'j1', updatedAt: '2026-11-30T10:00:00Z', failure: null } as StoredStatus;

describe('pc-run', () => {
  it('red gate: failing file:line, next fix, suspect count', () => {
    const r = fromGate({ ...base, sha: 'bbb', state: 'red', failed: ['tests/a.test.ts:12'], lastGreenSha: 'aaa' }, { commitCount: 4 });
    expect(r.failing[0]).toBe('tests/a.test.ts:12');
    expect(r.next).toBe('fix');
    expect(r.suspect).toEqual({ from: 'aaa', to: 'bbb', count: 4 });
    expect(r.runId).toBe('j1');
  });
  it('green gate: next none, no failing', () => {
    const r = fromGate({ ...base, sha: 'bbb', state: 'pass', failed: ['x'] });
    expect(r.next).toBe('none');
    expect(r.failing).toEqual([]);
  });
  it('not-run gate resubmits; failing capped', () => {
    expect(fromGate({ ...base, sha: 'b', state: 'not-run' }).next).toBe('resubmit');
    const many = Array.from({ length: 25 }, (_, i) => `f${String(i)}.ts:1`);
    expect(fromGate({ ...base, sha: 'b', state: 'red', failed: many }).failing).toHaveLength(FAILING_MAX);
  });
  it('nightly: red yields file:line, not-run exit 94 resubmits', () => {
    const n = { schema: 1, state: 'red', sha: 's', rawId: 'n1', startedAt: '', finishedAt: 'f', exit: 1, ranOn: 'pc', failed: [{ file: 'e2e/x.spec.ts', title: 't', line: 7 }], flaky: [], unrecorded: [], reason: '' } as NightlyStatus;
    expect(fromNightly(n).failing).toEqual(['e2e/x.spec.ts:7']);
    expect(fromNightly(n).next).toBe('fix');
    expect(fromNightly({ ...n, state: 'not-run', exit: 94, failed: [] }).next).toBe('resubmit');
  });
  it('nightly rows carry the run tier (absent reads as full)', () => {
    const n = { schema: 1, state: 'pass', sha: 's', rawId: 'n2', startedAt: '', finishedAt: 'f', exit: 0, ranOn: 'pc', failed: [], flaky: [], unrecorded: [], reason: '' } as NightlyStatus;
    expect(fromNightly(n).tier).toBe('full');
    expect(fromNightly({ ...n, tier: 'rest' }).tier).toBe('rest');
    expect(fromGate({ ...base, sha: 'b', state: 'pass' }).tier).toBeUndefined();
  });
});
