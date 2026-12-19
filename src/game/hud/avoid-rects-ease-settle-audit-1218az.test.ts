import { describe, expect, it } from 'vitest';
import { easeToward } from './avoid-rects';

describe('easeToward settle bound audit (1218az)', () => {
  it('a gap exactly settlePx still eases (settle is strictly under)', () => {
    // d = 5, settle 5: not snapped; one tau of time covers 1 - 1/e of the gap.
    expect(easeToward(0, 5, 1000, false, 5, 1000)).toBeCloseTo(5 * (1 - Math.exp(-1)), 10);
  });

  it('a gap just under settlePx snaps to the target', () => {
    expect(easeToward(0, 4.9, 1000, false, 5, 1000)).toBe(4.9);
  });
});
