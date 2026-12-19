import { describe, expect, it } from 'vitest';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { createMatch } from '../../match';
import { ARCADE_E, ArcadeE } from '../../state';
import { castDir, dirToward, isDiagonal8, setAim } from './aim';

function world(arcade: boolean) {
  return createMatch({
    simVersion: 10, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
}

describe('aim audit', () => {
  it('dirToward: an axis offset exactly 2x the other collapses to the axis, less stays diagonal', () => {
    const s = world(true).state;
    for (const id of [0, 1]) { s.w[id] = 0; s.h[id] = 0; }
    s.x[0] = 0; s.y[0] = 0;
    const at = (x: number, y: number): number => { s.x[1] = x; s.y[1] = y; return dirToward(s, 0, 1); };
    expect(at(10, 20)).toBe(6);
    expect(at(10, 19)).toBe(7);
    expect(at(20, 10)).toBe(0);
    expect(at(19, 10)).toBe(7);
    expect(at(-10, -10)).toBe(3);
    expect(at(-20, 10)).toBe(4);
  });
  it('dirToward measures between box centres', () => {
    const s = world(true).state;
    s.x[0] = 0; s.y[0] = 0; s.w[0] = 100; s.h[0] = 100;
    s.x[1] = 0; s.y[1] = 200; s.w[1] = 100; s.h[1] = 100;
    expect(dirToward(s, 0, 1)).toBe(6);
    s.w[1] = 300; // foe centre 150 right of 50 and 100 below: dx 100, dy 100 -> diagonal
    s.y[1] = 100;
    expect(dirToward(s, 0, 1)).toBe(7);
  });
  it('castDir uses aim-1 when set, else dir; Classic ignores aim', () => {
    const s = world(true).state;
    s.dir[0] = 2;
    expect(castDir(s, 0)).toBe(2);
    setAim(s, 0, 0);
    expect(s.arcade[0 * ARCADE_E + ArcadeE.aim]).toBe(1);
    expect(castDir(s, 0)).toBe(0);
    setAim(s, 0, 5);
    expect(castDir(s, 0)).toBe(5);
    const c = world(false).state;
    c.dir[0] = 3;
    expect(castDir(c, 0)).toBe(3);
  });
  it('isDiagonal8 is true only for 1, 3, 5, 7', () => {
    expect([-1, 0, 1, 2, 3, 4, 5, 6, 7].map(isDiagonal8)).toEqual([false, false, true, false, true, false, true, false, true]);
  });
});
