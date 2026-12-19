import { describe, expect, it } from 'vitest';
import { ELEMENT_MARKS } from './element-marks';

describe('ELEMENT_MARKS (1218bw)', () => {
  it('maps each element key to its exact code point', () => {
    expect(Object.keys(ELEMENT_MARKS)).toEqual(['fire', 'air', 'earth', 'water', 'void']);
    const cps = Object.values(ELEMENT_MARKS).map((m) => m.codePointAt(0));
    expect(cps).toEqual([0x25b2, 0x2248, 0x25a0, 0x25cf, 0x25c6]);
  });
  it('has no mark for unknown elements', () => {
    expect(ELEMENT_MARKS['plasma']).toBeUndefined();
    expect(Object.keys(ELEMENT_MARKS)).toHaveLength(5);
  });
});
