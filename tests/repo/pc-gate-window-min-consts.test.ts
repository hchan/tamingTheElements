import { describe, expect, it } from 'vitest';
import { WINDOW_END_MIN, WINDOW_START_MIN, inNightlyWindow } from '../../tools/ci/pc-gate-logic';

describe('PC gate nightly window minute constants', () => {
  it('pins the values as minutes since local midnight', () => {
    expect(WINDOW_START_MIN).toBe(1350); // 22:30
    expect(WINDOW_END_MIN).toBe(420); // 07:00
  });

  it('are whole minutes inside one day', () => {
    for (const v of [WINDOW_START_MIN, WINDOW_END_MIN]) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1440);
    }
  });

  it('the window wraps midnight: start is after end', () => {
    expect(WINDOW_START_MIN).toBeGreaterThan(WINDOW_END_MIN);
  });

  it('the window is 8.5 hours long', () => {
    expect(1440 - WINDOW_START_MIN + WINDOW_END_MIN).toBe(8.5 * 60);
  });

  it('inNightlyWindow agrees with the constants at the edges', () => {
    const at = (m: number): Date => new Date(2026, 0, 15, Math.floor(m / 60), m % 60);
    expect(inNightlyWindow(at(WINDOW_START_MIN))).toBe(true);
    expect(inNightlyWindow(at(WINDOW_START_MIN - 1))).toBe(false);
    expect(inNightlyWindow(at(WINDOW_END_MIN))).toBe(false);
    expect(inNightlyWindow(at(WINDOW_END_MIN - 1))).toBe(true);
  });
});
