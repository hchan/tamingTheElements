import { describe, expect, it } from 'vitest';
import { darkness, lightPhaseAt, lightTint } from './light-cycle';

describe('light-cycle audit 1218ak', () => {
  it('pins phase and blend at the half-cycle edges', () => {
    expect(lightPhaseAt(0, 1499)).toEqual({ phase: 'day', blend: 1000 });
    expect(lightPhaseAt(0, 1500)).toEqual({ phase: 'night', blend: 0 });
    expect(lightPhaseAt(0, 1575)).toEqual({ phase: 'night', blend: 500 });
    expect(lightPhaseAt(0, 1649)).toEqual({ phase: 'night', blend: 993 });
    expect(lightPhaseAt(0, 1650)).toEqual({ phase: 'night', blend: 1000 });
    expect(lightPhaseAt(0, 3000)).toEqual({ phase: 'day', blend: 0 });
    expect(lightPhaseAt(0, -5)).toEqual({ phase: 'day', blend: 1000 });
    expect(lightPhaseAt(0, 1575.9).blend).toBe(500);
  });

  it('darkness inverts for day and honours reduced motion', () => {
    expect(darkness({ phase: 'day', blend: 250 }, false)).toBe(750);
    expect(darkness({ phase: 'night', blend: 250 }, false)).toBe(250);
    expect(darkness({ phase: 'day', blend: 250 }, true)).toBe(0);
    expect(darkness({ phase: 'night', blend: 250 }, true)).toBe(1000);
  });

  it('mixes tint channels and alpha exactly', () => {
    expect(lightTint(0)).toEqual({ color: 0xffe2a8, alpha: 0.05 });
    expect(lightTint(1000)).toEqual({ color: 0x0c1440, alpha: 0.32 });
    const mid = lightTint(500);
    expect(mid.color).toBe((0x85 << 16) | (0x7b << 8) | 0x74);
    expect(mid.alpha).toBeCloseTo(0.185, 10);
  });
});
