import { afterEach, describe, expect, it, vi } from 'vitest';
import { JITTER_MAX_MS, randomJitterMs } from '../../tools/ci/pool-claim-wait';

describe('randomJitterMs', () => {
  afterEach(() => vi.restoreAllMocks());
  const at = (r: number): number => {
    vi.spyOn(Math, 'random').mockReturnValue(r);
    return randomJitterMs();
  };
  it('JITTER_MAX_MS is 10 s', () => { expect(JITTER_MAX_MS).toBe(10_000); });
  it('random 0 gives 0', () => { expect(at(0)).toBe(0); });
  it('random just under 1 gives JITTER_MAX_MS - 1', () => { expect(at(0.99999)).toBe(9999); });
  it('random 0.5 gives half the max', () => { expect(at(0.5)).toBe(5000); });
  it('is always a whole number below the max', () => {
    for (const r of [0.123456, 0.333333, 0.7777777, 0.99999]) {
      const v = at(r);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeLessThan(JITTER_MAX_MS);
    }
  });
});
