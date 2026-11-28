import { describe, expect, it } from 'vitest';
import { STRIKE_GLOBAL_MAX, STRIKE_GLOBAL_WINDOW_TICKS, STRIKE_MIN_GAP_TICKS, StrikeBudget, fxTier, strikeAge, strikePeriod } from './idle-aura-schedule';

describe('idle-aura-schedule', () => {
  it('strikePeriod stays within 40..80 ticks and is deterministic', () => {
    for (let s = 0; s < 50; s++) {
      const p = strikePeriod(s);
      expect(p).toBeGreaterThanOrEqual(40);
      expect(p).toBeLessThanOrEqual(80);
      expect(strikePeriod(s)).toBe(p);
    }
  });

  it('strikeAge is -1 for negative ticks and each period has one 3..5 tick strike counting from 0', () => {
    expect(strikeAge(3, -1)).toBe(-1);
    const p = strikePeriod(3);
    for (let n = 0; n < 5; n++) {
      const ages: number[] = [];
      for (let t = n * p; t < (n + 1) * p; t++) ages.push(strikeAge(3, t));
      const on = ages.filter((a) => a >= 0);
      expect(on.length).toBeGreaterThanOrEqual(3);
      expect(on.length).toBeLessThanOrEqual(5);
      expect(on).toEqual(on.map((_, i) => i));
    }
  });

  it('StrikeBudget refuses a same-slot strike inside the minimum gap', () => {
    const b = new StrikeBudget();
    expect(b.allow(1, 1000)).toBe(true);
    expect(b.allow(1, 1000 + STRIKE_MIN_GAP_TICKS - 1)).toBe(false);
    expect(b.allow(1, 1000 + STRIKE_MIN_GAP_TICKS + STRIKE_GLOBAL_WINDOW_TICKS)).toBe(true);
  });

  it('StrikeBudget caps starts across heroes per window, and clear/rewind resets', () => {
    const b = new StrikeBudget();
    for (let i = 0; i < STRIKE_GLOBAL_MAX; i++) expect(b.allow(i, 1000 + i)).toBe(true);
    expect(b.allow(5, 1010)).toBe(false);
    expect(b.allow(5, 1000 + STRIKE_GLOBAL_WINDOW_TICKS)).toBe(true);
    b.clear();
    expect(b.allow(0, 1)).toBe(true);
    expect(b.allow(0, 0)).toBe(true); // tick went backwards: cleared
  });

  it('fxTier picks phone for coarse or few cores, full otherwise (0 cores = unknown)', () => {
    expect(fxTier(false, 8, 10)).toBe('full');
    expect(fxTier(false, 0, 10)).toBe('full');
    expect(fxTier(true, 8, 10)).toBe('phone');
    expect(fxTier(false, 4, 10)).toBe('phone');
  });

  it('fxTier steps down on a slow frame delta, never back up, and clamps at min', () => {
    expect(fxTier(false, 8, 30)).toBe('phone');
    expect(fxTier(false, 8, 24)).toBe('full');
    expect(fxTier(false, 8, 5, 'phone')).toBe('phone');
    expect(fxTier(false, 8, 30, 'phone')).toBe('min');
    expect(fxTier(true, 2, 99, 'min')).toBe('min');
  });
});
