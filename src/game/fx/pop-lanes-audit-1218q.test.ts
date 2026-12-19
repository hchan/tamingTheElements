import { describe, expect, it } from 'vitest';
import { POP_LANE_PX, POP_MAX_LANES, POP_NEAR_X, POP_NEAR_Y, POP_CEIL_FLOOR, POP_NUMBER_CLEAR_PX, clearOfChips, clearOfRectLists, popCeil, popLaneLift } from './pop-lanes';

describe('pop-lanes exact values (audit 1218q)', () => {
  it('pins the constants', () => {
    expect([POP_LANE_PX, POP_NEAR_X, POP_NEAR_Y, POP_MAX_LANES, POP_NUMBER_CLEAR_PX, POP_CEIL_FLOOR]).toEqual([22, 110, 70, 3, 66, 102]);
  });
  it('lifts by whole lanes and caps at three lanes', () => {
    expect(popLaneLift([], 100, 300)).toBe(0);
    expect(popLaneLift([{ x: 100, y: 300 }], 100, 300)).toBe(22);
    expect(popLaneLift([{ x: 100, y: 300 }, { x: 100, y: 278 }], 100, 300)).toBe(44);
    expect(popLaneLift([{ x: 100, y: 300 }, { x: 100, y: 278 }, { x: 100, y: 256 }], 100, 300)).toBe(66);
  });
  it('near box edges are exclusive; a pop is taken within half a lane (<11)', () => {
    expect(popLaneLift([{ x: 210, y: 300 }], 100, 300)).toBe(0);
    expect(popLaneLift([{ x: 209, y: 300 }], 100, 300)).toBe(22);
    expect(popLaneLift([{ x: 100, y: 310 }], 100, 300)).toBe(22);
    expect(popLaneLift([{ x: 100, y: 311 }], 100, 300)).toBe(0);
    expect(popLaneLift([{ x: 100, y: 300, lift: 22 }], 100, 300)).toBe(0);
  });
  it('popCeil takes the max chip bottom plus pad over overlapping chips only', () => {
    expect(popCeil(undefined, 0, 10)).toBe(102);
    expect(popCeil([[{ x: 50, y: 90, w: 40, h: 20 }]], 0, 60)).toBe(114);
    expect(popCeil([[{ x: 50, y: 90, w: 40, h: 20 }]], 0, 50)).toBe(102);
    expect(popCeil([[{ x: 50, y: 90, w: 40, h: 20 }]], 90, 99)).toBe(102);
    expect(popCeil([[{ x: 50, y: 90, w: 40, h: 20 }], [{ x: 50, y: 100, w: 40, h: 30 }]], 60, 70)).toBe(134);
    expect(popCeil([[{ x: 50, y: 10, w: 40, h: 20 }]], 60, 70, 0, 7)).toBe(37);
  });
  it('clearOfChips slides down under touched chips and chains', () => {
    expect(clearOfChips(undefined, 0, 10, 50, 20)).toBe(50);
    expect(clearOfChips([[{ x: 0, y: 40, w: 100, h: 20 }]], 10, 20, 50, 20)).toBe(64);
    expect(clearOfChips([[{ x: 0, y: 40, w: 100, h: 20 }, { x: 0, y: 66, w: 100, h: 20 }]], 10, 20, 50, 20)).toBe(90);
    expect(clearOfChips([[{ x: 0, y: 40, w: 100, h: 20 }]], 10, 20, 100, 20)).toBe(100);
  });
  it('clearOfRectLists lifts bottom to rect.y - gap and ignores missing lists', () => {
    expect(clearOfRectLists(50, 100, 10, 20, [undefined], 4)).toBe(100);
    expect(clearOfRectLists(50, 100, 10, 20, [[{ x: 40, y: 90, w: 30, h: 20 }]], 4)).toBe(86);
    expect(clearOfRectLists(50, 100, 10, 20, [[{ x: 40, y: 90, w: 30, h: 20 }], [{ x: 30, y: 60, w: 60, h: 20 }]], 4)).toBe(56);
  });
});
