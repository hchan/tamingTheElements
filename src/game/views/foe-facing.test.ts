import { describe, expect, it } from 'vitest';
import { drawnFacing, nearestFoeX } from './foe-facing';

const EAST = 0;
const WEST = 4;

describe('drawnFacing', () => {
  it('turns a stunned hero toward a foe that crossed over (aim east, foe west)', () => {
    expect(drawnFacing(EAST, true, 300, 100, EAST)).toBe(WEST);
  });
  it('turns the other way too, and maps a diagonal away to the plain side', () => {
    expect(drawnFacing(WEST, true, 300, 900, WEST)).toBe(EAST);
    expect(drawnFacing(3, true, 300, 900, 3)).toBe(EAST);
  });
  it('keeps a locked hero already facing the foe, including a diagonal toward it', () => {
    expect(drawnFacing(5, true, 300, 100, 5)).toBe(5);
    expect(drawnFacing(EAST, true, 300, 900, EAST)).toBe(EAST);
  });
  it('leaves a free hero alone (held diagonal retreat stays)', () => {
    expect(drawnFacing(EAST, false, 300, 100, EAST)).toBe(EAST);
  });
  it('keeps the last drawn side at dx = 0 and with no foe', () => {
    expect(drawnFacing(EAST, true, 300, 300, WEST)).toBe(WEST);
    expect(drawnFacing(EAST, true, 300, Number.NaN, EAST)).toBe(EAST);
  });
});

describe('nearestFoeX', () => {
  it('picks the nearest living foe by x and skips team mates and absent slots', () => {
    const have = [1, 1, 1, 0];
    const team = [0, 1, 1, 1];
    const simX = [300, 900, 500, 320];
    expect(nearestFoeX(300, 0, have, team, simX)).toBe(500);
  });
  it('is NaN with no foe', () => {
    expect(nearestFoeX(0, 0, [1], [0], [0])).toBeNaN();
  });
});
