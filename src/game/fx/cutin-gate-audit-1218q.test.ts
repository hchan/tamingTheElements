import { describe, expect, it } from 'vitest';
import { CUTIN_ALPHA, CUTIN_HEROES, CUTIN_MS, CUTIN_SLIDE, ORIGINAL_CUTIN_HEROES, cutinFlipX, cutinFrame, cutinKey } from './cutin-gate';

describe('cutin-gate exact values (audit 1218q)', () => {
  it('pins constants and hero counts', () => {
    expect([CUTIN_MS, CUTIN_ALPHA, CUTIN_SLIDE]).toEqual([600, 0.92, 32]);
    expect(CUTIN_HEROES.size).toBe(12);
    expect(ORIGINAL_CUTIN_HEROES.size).toBe(9);
    expect(cutinKey('pax')).toBe('cutin:pax');
  });
  it('cutinFrame at fade-in, hold and fade-out points', () => {
    const o = { alpha: 0, dx: 0 };
    expect(cutinFrame(60, false, 1, o)).toEqual({ alpha: 0.92 * 0.5, dx: 8 });
    expect(cutinFrame(60, false, -1, o).dx).toBe(-8);
    expect(cutinFrame(60, true, -1, o)).toEqual({ alpha: 0.46, dx: 0 });
    expect(cutinFrame(120, false, 1, o)).toEqual({ alpha: 0.92, dx: 0 });
    expect(cutinFrame(510, false, 1, o).alpha).toBeCloseTo(0.92 * 0.5, 12);
    expect(cutinFrame(420, false, 1, o).alpha).toBe(0.92);
  });
  it('cutinFrame writes into and returns the given out object', () => {
    const o = { alpha: -1, dx: -1 };
    expect(cutinFrame(0, true, 1, o)).toBe(o);
    expect(o).toEqual({ alpha: 0, dx: 0 });
  });
  it('flip table', () => {
    expect([cutinFlipX(1, -1), cutinFlipX(1, 1), cutinFlipX(-1, -1), cutinFlipX(-1, 1), cutinFlipX(0, -1), cutinFlipX(0, 1)]).toEqual([false, true, true, false, false, false]);
  });
});
