import { describe, expect, it } from 'vitest';
import {
  COMBO_POP_MS, COMBO_POP_SCALE, NUMBER_MS, NUMBER_RISE_PX, NUMBER_TOP, clampNumber, clearOfPops, comboAlpha, comboLabel, comboScale, numberAlpha,
  numberHeld, numberLabel, numberRise, projectToHud, numberGapX, spaceNumber, NUMBER_POP_GAP, type ComboShown, type HudRect,
} from './damage-number-math';

const FRAME: HudRect = { x: 0, y: 0, w: 1280, h: 720 };
const combo = (o: Partial<ComboShown>): ComboShown => ({ hits: 3, damage: 10, hold: 1000, pop: 0, live: true, serial: 0, victim: 0, ax: 0, ay: 0, laneX: 0, anchored: false, ...o });

describe('damage-number-math', () => {
  it('numberRise rises to NUMBER_RISE_PX and stays put when reduced', () => {
    expect(numberRise(0, false)).toBeCloseTo(0);
    expect(numberRise(NUMBER_MS * 2, false)).toBe(-NUMBER_RISE_PX);
    expect(numberRise(NUMBER_MS, true)).toBe(0);
  });

  it('numberAlpha is full for half the life, then fades to 0', () => {
    expect(numberAlpha(NUMBER_MS / 2)).toBe(1);
    expect(numberAlpha(NUMBER_MS * 0.75)).toBeCloseTo(0.5);
    expect(numberAlpha(NUMBER_MS * 2)).toBe(0);
  });

  it('numberLabel rounds, floors real damage at 1 and tags counters', () => {
    expect(numberLabel(0.2, false)).toBe('1');
    expect(numberLabel(0, false)).toBe('0');
    expect(numberLabel(12.6, true)).toBe('13 COUNTER');
  });

  it('combo label, scale and alpha', () => {
    expect(comboLabel(4, 20.4)).toBe('4 HITS\n20 DMG');
    expect(comboScale(combo({ pop: 0 }), false)).toBeCloseTo(1 + COMBO_POP_SCALE);
    expect(comboScale(combo({ pop: COMBO_POP_MS }), false)).toBe(1);
    expect(comboScale(combo({ pop: 0 }), true)).toBe(1);
    expect(comboAlpha(combo({ hold: 150 }))).toBeCloseTo(0.5);
    expect(comboAlpha(combo({ hold: 900 }))).toBe(1);
  });

  it('numberAlpha fades from the half-life point and combo scale settles quadratically', () => {
    expect(numberAlpha(NUMBER_MS / 2 + 1)).toBeLessThan(1);
    expect(comboScale(combo({ pop: COMBO_POP_MS / 2 }), false)).toBeCloseTo(1 + COMBO_POP_SCALE * 0.75);
  });

  it('numberHeld only holds a fresh number while a call is up', () => {
    expect(numberHeld({ age: 0, held: 0 }, true)).toBe(true);
    expect(numberHeld({ age: 0, held: 400 }, true)).toBe(false);
    expect(numberHeld({ age: 5, held: 0 }, true)).toBe(false);
    expect(numberHeld({ age: 0, held: 0 }, false)).toBe(false);
  });

  it('projectToHud maps linearly', () => {
    const out = { x: 0, y: 0 };
    projectToHud(150, 100, { x: 100, y: 0, w: 200, h: 100 }, FRAME, out);
    expect(out).toEqual({ x: 320, y: 720 });
  });

  it('clampNumber keeps a number below the HUD band and inside the sides', () => {
    const p = clampNumber(-50, 0, 20, 30, FRAME, []);
    expect(p.x).toBe(36);
    expect(p.y).toBe(NUMBER_TOP + 30);
  });

  it('clampNumber centres a number too wide for the frame and stops it above the action bar', () => {
    expect(clampNumber(5, 300, 20, 30, { x: 0, y: 0, w: 60, h: 720 }, []).x).toBe(30);
    expect(clampNumber(600, 900, 20, 30, FRAME, []).y).toBe(720 - 88);
  });

  it('clampNumber slides up to NUMBER_MAX_SLIDE past a rect, else drops under it; a number at the centre slides left', () => {
    const rect = { x: 500, y: 250, w: 100, h: 60 };
    // want 620 is exactly NUMBER_MAX_SLIDE from 500: it slides, y unchanged.
    expect(clampNumber(500, 300, 20, 30, FRAME, [rect])).toEqual({ x: 620, y: 300 });
    // dead centre is not "left of centre": slides to the rect's left side.
    expect(clampNumber(640, 300, 20, 30, FRAME, [{ x: 600, y: 250, w: 80, h: 60 }])).toEqual({ x: 580, y: 300 });
  });

  it('clearOfPops breaks an equal-distance tie toward the frame centre', () => {
    const out = { x: 0, y: 0 };
    // obstacle centred on x = 700 (right of centre 640): tie goes left; centred on 580 (left of centre): tie goes right.
    clearOfPops(700, 300, 20, 30, FRAME, [{ x: 660, y: 250, w: 80, h: 60 }], 1, out);
    expect(out).toEqual({ x: 660 - 8 - 20, y: 300 });
    clearOfPops(580, 300, 20, 30, FRAME, [{ x: 540, y: 250, w: 80, h: 60 }], 1, out);
    expect(out).toEqual({ x: 620 + 8 + 20, y: 300 });
  });

  it('clearOfPops moves a number off an obstacle', () => {
    const out = { x: 0, y: 0 };
    clearOfPops(640, 300, 20, 30, FRAME, [{ x: 600, y: 250, w: 80, h: 60 }], 1, out);
    expect(out.x + 20 <= 600 - 8 || out.x - 20 >= 680 + 8 || out.y <= 250 - 8).toBe(true);
  });
});

describe('number spacing', () => {
  it('numberGapX is at least a digit of the mean size and never under the plain gap', () => {
    expect(numberGapX(100, 100)).toBeGreaterThanOrEqual(0.626 * (100 / 1.15));
    expect(numberGapX(4, 4)).toBe(NUMBER_POP_GAP);
  });

  it('clearOfPops keeps the wide gap from a number only, not from a word call-out', () => {
    const at = (number: boolean): number => clearOfPops(300, 300, 20, 40, FRAME, [{ x: 332, y: 260, w: 60, h: 40, number }], 1, { x: 0, y: 0 }).x;
    expect(at(false)).toBe(300);
    expect(at(true)).toBe(332 - numberGapX(40, 40) - 20);
  });

  it('spaceNumber keeps the spot when the trigger boxes are clear or nothing fits', () => {
    const box = { x: 500, y: 300, w: 100, h: 60 };
    expect(spaceNumber(100, 330, 80, 60, [box], [box], FRAME)).toEqual({ x: 100, y: 330 });
    expect(spaceNumber(550, 330, 80, 60, [box], [box], { x: 540, y: 320, w: 20, h: 20 })).toEqual({ x: 550, y: 330 });
  });
});
