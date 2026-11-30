import { describe, expect, it } from 'vitest';
import { buildGateResult, isStale } from '../../tools/ci/gate-result';

describe('gate result file', () => {
  it('builds the shape with an injected clock', () => {
    const r = buildGateResult({ gate: 'fast', sha: 'abc', exit: 0, startedMs: 0, now: () => 1000, dirty: false });
    expect(r).toEqual({ gate: 'fast', sha: 'abc', exit: 0, startedAt: '1970-01-01T00:00:00.000Z', finishedAt: '1970-01-01T00:00:01.000Z', dirty: false });
  });
  it('detects a stale sha', () => {
    expect(isStale({ sha: 'abc' }, 'abc')).toBe(false);
    expect(isStale({ sha: 'abc' }, 'def')).toBe(true);
  });
});
