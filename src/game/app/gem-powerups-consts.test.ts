import { describe, expect, it } from 'vitest';
import { GEM_BUFF_TICKS, GEM_POWERUPS, GEMS_PER_ROUND, GIANT_HURTBOX_CAP_PM, GIANT_SCALE_PM } from './gem-powerups';

describe('gem power-up constants', () => {
  it('places three gems per round', () => {
    expect(GEMS_PER_ROUND).toBe(3);
  });
  it('caps the giant hurtbox below the full strength scale', () => {
    expect(GIANT_SCALE_PM).toBe(2000);
    expect(GIANT_HURTBOX_CAP_PM).toBeLessThan(GIANT_SCALE_PM);
    expect(GIANT_HURTBOX_CAP_PM).toBeGreaterThan(1000);
  });
  it('gives one power-up per kind for each gem element, matching the per-round count', () => {
    for (const list of Object.values(GEM_POWERUPS)) expect(list).toHaveLength(GEMS_PER_ROUND);
  });
  it('lasts 12 s at 50 Hz', () => {
    expect(GEM_BUFF_TICKS).toBe(12 * 50);
  });
});
