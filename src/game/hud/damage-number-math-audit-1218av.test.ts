import { describe, expect, it } from 'vitest';
import { clampNumber, clearOfPops, comboAlpha, comboLabel, comboScale, numberAlpha, numberHeld, numberLabel, numberRise, projectToHud } from './damage-number-math';

const F = { x: 0, y: 0, w: 1280, h: 720 };
const combo = (c: object): never => c as never;

describe('damage-number-math exact values (1218av)', () => {
  it('pins rise, alpha and labels', () => {
    expect([numberRise(280, false), numberRise(9999, false), numberRise(5, true)]).toEqual([-12, -24, 0]);
    expect(numberAlpha(280)).toBe(1);
    expect(numberAlpha(281)).toBeCloseTo(0.9964285714, 9);
    expect([numberAlpha(420), numberAlpha(560), numberAlpha(900)]).toEqual([0.5, 0, 0]);
    expect([numberLabel(0.2, false), numberLabel(0, true), numberLabel(7.5, true)]).toEqual(['1', '0 COUNTER', '8 COUNTER']);
    expect(comboLabel(5, 12.5)).toBe('5 HITS\n13 DMG');
  });
  it('pins combo alpha, scale and held boundary', () => {
    expect([comboAlpha(combo({ hold: 150 })), comboAlpha(combo({ hold: 600 }))]).toEqual([0.5, 1]);
    expect([0, 100, 200].map((pop) => comboScale(combo({ pop }), false))).toEqual([1.3, 1.225, 1]);
    expect(comboScale(combo({ pop: 0 }), true)).toBe(1);
    expect([numberHeld({ age: 0, held: 399 }, true), numberHeld({ age: 0, held: 400 }, true), numberHeld({ age: 1, held: 0 }, true)]).toEqual([true, false, false]);
  });
  it('pins projection and clampNumber', () => {
    expect(projectToHud(50, 25, { x: 0, y: 0, w: 100, h: 100 }, { x: 10, y: 20, w: 1280, h: 720 }, { x: 0, y: 0 })).toEqual({ x: 650, y: 200 });
    expect(clampNumber(0, 0, 20, 30, F, [])).toEqual({ x: 36, y: 150 });
    expect(clampNumber(2000, 900, 20, 30, F, [])).toEqual({ x: 1244, y: 632 });
    expect(clampNumber(640, 300, 20, 30, F, [{ x: 600, y: 250, w: 100, h: 60 }])).toEqual({ x: 580, y: 300 });
    expect(clampNumber(100, 300, 20, 30, F, [{ x: 60, y: 250, w: 100, h: 60 }])).toEqual({ x: 180, y: 300 });
    expect(clampNumber(300, 640, 20, 30, F, [{ x: 260, y: 560, w: 300, h: 60 }])).toEqual({ x: 300, y: 632 });
    expect(clampNumber(100, 300, 20, 30, F, [{ x: 100, y: 250, w: 100, h: 60 }])).toEqual({ x: 220, y: 300 });
  });
  it('pins clearOfPops', () => {
    const o = { x: 0, y: 0 };
    expect(clearOfPops(700, 300, 20, 30, F, [{ x: 660, y: 280, w: 80, h: 40 }], 1, { x: 0, y: 0 })).toEqual({ x: 632, y: 300 });
    expect(clearOfPops(300, 300, 20, 30, F, [{ x: 290, y: 280, w: 40, h: 40 }], 1, o)).toEqual({ x: 262, y: 300 });
    expect(clearOfPops(300, 300, 20, 30, F, [{ x: 290, y: 280, w: 40, h: 40 }], 0, { x: 0, y: 0 })).toEqual({ x: 300, y: 300 });
    expect(clearOfPops(30, 50, 20, 30, F, [{ x: 20, y: 20, w: 1240, h: 60 }], 1, { x: 0, y: 0 })).toEqual({ x: 30, y: 150 });
  });
});
