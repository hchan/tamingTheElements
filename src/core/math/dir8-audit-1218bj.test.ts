import { describe, expect, it } from 'vitest';
import { DIR8_X, DIR8_Y, dir8FromSigns } from './dir8';

describe('dir8 mutation audit (1218bj)', () => {
  it('pins the exact vector table order (east, then counter-clockwise, y down)', () => {
    expect([...DIR8_X]).toEqual([1, 1, 0, -1, -1, -1, 0, 1]);
    expect([...DIR8_Y]).toEqual([0, -1, -1, -1, 0, 1, 1, 1]);
  });

  it('maps every sign pair to its index', () => {
    const expected: [number, number, number][] = [
      [1, 0, 0],
      [1, -1, 1],
      [0, -1, 2],
      [-1, -1, 3],
      [-1, 0, 4],
      [-1, 1, 5],
      [0, 1, 6],
      [1, 1, 7],
    ];
    for (const [x, y, i] of expected) expect(dir8FromSigns(x, y)).toBe(i);
  });

  it('reduces large and fractional components by sign only', () => {
    expect(dir8FromSigns(250, 0.001)).toBe(7);
    expect(dir8FromSigns(-0.5, -900)).toBe(3);
    expect(dir8FromSigns(0, 42)).toBe(6);
    expect(dir8FromSigns(-7, 0)).toBe(4);
  });

  it('returns -1 only for the zero pair and treats -0 as zero', () => {
    expect(dir8FromSigns(0, 0)).toBe(-1);
    expect(dir8FromSigns(-0, 0)).toBe(-1);
    expect(dir8FromSigns(0, -0)).toBe(-1);
  });
});
