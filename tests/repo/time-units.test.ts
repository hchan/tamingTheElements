import { describe, expect, it } from 'vitest';
import { DAY_MS, HOUR_MS, MIN_MS, pad2 } from '../../tools/ci/time-units';

describe('tools/ci/time-units', () => {
  it('exports exact millisecond values', () => {
    expect(MIN_MS).toBe(60 * 1000);
    expect(HOUR_MS).toBe(60 * MIN_MS);
    expect(DAY_MS).toBe(24 * HOUR_MS);
  });

  it('pad2 zero-pads to two digits', () => {
    expect(pad2(0)).toBe('00');
    expect(pad2(7)).toBe('07');
    expect(pad2(12)).toBe('12');
  });
});
