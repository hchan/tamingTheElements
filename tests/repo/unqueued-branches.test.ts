import { describe, expect, it } from 'vitest';
import { lastRcs, unqueuedLine, unqueuedReport, type UnqueuedDeps } from '../../tools/ci/unqueued-branches';

const deps = (over: Partial<UnqueuedDeps> = {}): UnqueuedDeps => ({
  branches: () => ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'],
  aheadOfMain: (b) => (b === 'i' ? 0 : 1),
  queueText: () => 'a\tMerge a\n',
  logText: () => ['mq: b rc=1', 'mq: c rc=0', 'mq: d rc=7 markers=0 why: x', 'mq: e rc=19', 'mq: f rc=1', 'mq: g rc=2', 'mq: h rc=3', 'mq: b rc=5', 'mq: i rc=1'].join('\n'),
  ...over,
});

describe('unqueued branches', () => {
  it('counts unqueued branches ahead of main and failed ones, newest first, capped at 5', () => {
    const r = unqueuedReport(deps());
    expect(r.unqueued).toBe(7); // b..h; a is queued, i is 0 ahead
    expect(r.failedNotRetried).toBe(6); // c passed
    expect(r.newest.map((n) => `${n.branch}=${String(n.rc)}`)).toEqual(['b=5', 'h=3', 'g=2', 'f=1', 'e=19']);
  });
  it('uses the last rc per branch', () => {
    expect(lastRcs('mq: x rc=1\nmq: x rc=0').get('x')?.rc).toBe(0);
  });
  it('formats the coord:show line', () => {
    expect(unqueuedLine(unqueuedReport(deps()))).toBe('unqueued branches: 7 (failed not retried: 6; newest: b rc=5, h rc=3, g rc=2, f rc=1, e rc=19)');
    expect(unqueuedLine({ unqueued: 0, failedNotRetried: 0, newest: [], classified: [] })).toBe('unqueued branches: 0 (failed not retried: 0)');
  });
});
