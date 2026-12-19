import { describe, expect, it } from 'vitest';
import * as G from './gems';

describe('gem tables', () => {
  it('power kinds of each element are 0..GEM_KINDS-1, distinct', () => {
    for (const t of [G.GemFire, G.GemWater, G.GemEarth, G.GemAir]) {
      const vals = Object.values(t).sort((a, b) => a - b);
      expect(vals).toEqual([0, 1, 2]);
      expect(vals.length).toBe(G.GEM_KINDS);
    }
  });

  it('fallback slots are [left-half, centre-line] with the centre gem on x=0', () => {
    expect(G.GEM_FALLBACK_SLOTS.length).toBe(2);
    expect(G.GEM_FALLBACK_SLOTS.map((s) => s[0])).toEqual([-240, 0]);
    for (const [, y] of G.GEM_FALLBACK_SLOTS) expect(y).toBeGreaterThanOrEqual(G.GEM_EDGE_PX);
  });

  it('three gems per round fit the two-slot fallback (mirrored pair plus centre)', () => {
    expect(G.GEMS_PER_ROUND).toBe(G.GEM_FALLBACK_SLOTS.length + 1);
  });

  it('count and tick constants are positive integers', () => {
    for (const n of [G.GEMS_PER_ROUND, G.GEM_KINDS, G.GEM_BOX_PX, G.GEM_REDRAWS, G.GEM_BUFF_TICKS, G.GEM_SHARD_COUNT, G.GEM_SHARD_GRACE_TICKS, G.GEM_TIDAL_TICKS, G.GEM_QUAKE_STUN_TICKS, G.GEM_SLIPSTREAM_EVERY]) {
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThan(0);
    }
  });

  it('permille scales point the right way', () => {
    expect(G.GEM_GIANT_HURTBOX_CAP_PM).toBeLessThan(G.GEM_GIANT_SCALE_PM);
    expect(G.GEM_GIANT_HURTBOX_CAP_PM).toBeGreaterThan(1000);
    expect(G.GEM_SHARD_DAMAGE_PM).toBeLessThan(1000);
    expect(G.GEM_SHARD_SIZE_PM).toBeLessThan(1000);
    expect(G.GEM_SKIN_PM).toBeLessThan(1000);
    expect(G.GEM_TAILWIND_PM).toBeGreaterThan(1000);
    expect(G.GEM_DOUBLE_PM).toBeGreaterThan(1000);
    expect(G.GEM_TIDAL_SLOW_PM).toBeGreaterThan(0);
    expect(G.GEM_TIDAL_SLOW_PM).toBeLessThan(1000);
  });

  it('placement: spacing exceeds the pickup box; spawn clearance exceeds spacing', () => {
    expect(G.GEM_SPACING_PX).toBeGreaterThan(G.GEM_BOX_PX);
    expect(G.GEM_SPAWN_CLEAR_PX).toBeGreaterThan(G.GEM_SPACING_PX);
    expect(G.GEM_EDGE_PX).toBeGreaterThanOrEqual(G.GEM_BOX_PX / 2);
  });

  it('buff lasts 12 s at 50 Hz', () => {
    expect(G.GEM_BUFF_TICKS).toBe(12 * 50);
  });
});
