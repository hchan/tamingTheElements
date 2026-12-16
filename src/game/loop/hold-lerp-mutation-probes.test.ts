import { describe, expect, it } from 'vitest';
import { HoldLerp } from './hold-lerp';

describe('HoldLerp mutation probes', () => {
  it('keeps a jump of exactly 8 ticks (held clock) but resets on 9', () => {
    const kept = new HoldLerp();
    kept.sample(0, 0, false, false);
    kept.sample(8, 0, false, false);
    expect(kept.fraction(0)).toBe(1);

    const reset = new HoldLerp();
    reset.sample(0, 0, false, false);
    reset.sample(9, 0, false, false);
    expect(reset.fraction(0)).toBe(0);
  });
});
