import { describe, expect, it } from 'vitest';
import { drillFinding } from '../../tools/ci/slo-logic';

describe('drillFinding', () => {
  it('returns the fixed fake-breach finding', () => {
    expect(drillFinding()).toEqual({
      stage: 'drill',
      missed: 2,
      level: 'breach',
      cause: 'drill: fake breach',
      next: 'pnpm slo:check --ack drill "done"',
      acked: false,
    });
  });

  it('returns a fresh object per call (mutation does not leak)', () => {
    const a = drillFinding();
    const b = drillFinding();
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
    a.missed = 99;
    a.acked = true;
    expect(b.missed).toBe(2);
    expect(b.acked).toBe(false);
    expect(drillFinding().missed).toBe(2);
  });
});
