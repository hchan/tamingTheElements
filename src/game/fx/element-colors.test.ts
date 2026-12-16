import { describe, expect, it } from 'vitest';
import { ELEMENT_COLORS, STAGE_ELEMENTS } from './element-colors';

describe('element colours', () => {
  it('gives every element a distinct nonzero 24-bit colour', () => {
    const colours = Object.values(ELEMENT_COLORS);
    for (const c of colours) {
      expect(Number.isInteger(c)).toBe(true);
      expect(c).toBeGreaterThan(0);
      expect(c).toBeLessThanOrEqual(0xffffff);
    }
    expect(new Set(colours).size).toBe(colours.length);
  });

  it('pins the four stage element colours', () => {
    expect(ELEMENT_COLORS.fire).toBe(0xff7a1a);
    expect(ELEMENT_COLORS.water).toBe(0x3aa0ff);
    expect(ELEMENT_COLORS.air).toBe(0xc8f0ff);
    expect(ELEMENT_COLORS.earth).toBe(0xc89650);
  });

  it('lists the four stage elements once each, in stage order', () => {
    expect([...STAGE_ELEMENTS]).toEqual(['fire', 'water', 'earth', 'air']);
    expect(new Set(STAGE_ELEMENTS).size).toBe(4);
    for (const e of STAGE_ELEMENTS) expect(ELEMENT_COLORS[e], e).toBeTypeOf('number');
  });
});
