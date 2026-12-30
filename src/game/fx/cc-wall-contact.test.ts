import { describe, expect, it } from 'vitest';
import { axisContact, hitWall, WALL_REACH_PX } from './cc-wall-contact';

const FAR = 500;

describe('axisContact', () => {
  it('names the nearer wall by sign, for a hero arriving against either', () => {
    expect(axisContact(0, FAR, -14, true)).toBe(-4);
    expect(axisContact(FAR, 0, 14, true)).toBe(4);
    expect(axisContact(-3, FAR, -14, true)).toBe(-4);
  });

  it('counts an arrival without a hit (a lunge into the wall), and nothing else without one', () => {
    expect(axisContact(FAR, 0, 14, false)).toBe(4);
    expect(axisContact(0, FAR, 0, false)).toBe(0);
    expect(axisContact(5, FAR, 14, false)).toBe(0);
    expect(axisContact(0, FAR, 14, false)).toBe(0);
  });

  it('ranks a hit hero leaving the wall over one held flush, over one merely near', () => {
    expect(axisContact(10, FAR, 8, true)).toBe(-3);
    expect(axisContact(FAR, 10, -8, true)).toBe(3);
    expect(axisContact(0, FAR, 0, true)).toBe(-2);
    expect(axisContact(10, FAR, 0, true)).toBe(-1);
    expect(axisContact(10, FAR, -8, true)).toBe(-1);
  });

  it(`reaches ${String(WALL_REACH_PX)} px off the wall and no further`, () => {
    expect(axisContact(WALL_REACH_PX, FAR, 8, true)).toBe(-3);
    expect(axisContact(WALL_REACH_PX + 1, FAR, 8, true)).toBe(0);
  });
});

describe('hitWall', () => {
  it('keeps the surest axis and drops the wall the hero slides along', () => {
    expect(hitWall(-4, 1)).toBe(-1);
    expect(hitWall(1, -4)).toBe(0);
    expect(hitWall(3, -2)).toBe(1);
  });

  it('keeps both walls of an even corner, and neither when there is none', () => {
    expect([hitWall(4, -4), hitWall(-4, 4)]).toEqual([1, -1]);
    expect(hitWall(0, 0)).toBe(0);
    expect(hitWall(0, 4)).toBe(0);
  });
});
