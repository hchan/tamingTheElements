import { describe, expect, it } from 'vitest';
import { DAY_MS, HOUR_MS, MIN_MS } from '../../tools/ci/time-units';

describe('tools/ci/time-units', () => {
  it('exports exact millisecond values', () => {
    expect(MIN_MS).toBe(60 * 1000);
    expect(HOUR_MS).toBe(60 * MIN_MS);
    expect(DAY_MS).toBe(24 * HOUR_MS);
  });
});
