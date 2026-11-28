import { describe, expect, it } from 'vitest';
import { ELEMENT_MARKS } from './element-marks';

describe('ELEMENT_MARKS', () => {
  it('pins the glyph of each element', () => {
    expect(ELEMENT_MARKS).toEqual({ fire: '▲', air: '≈', earth: '■', water: '●', void: '◆' });
  });

  it('gives every element a distinct single-character mark', () => {
    const marks = Object.values(ELEMENT_MARKS);
    expect(new Set(marks).size).toBe(5);
    expect(marks.map((m) => m.length)).toEqual([1, 1, 1, 1, 1]);
  });
});
