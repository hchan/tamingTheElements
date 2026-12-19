import { describe, expect, it } from 'vitest';
import * as G from './gems';

describe('gems exact structure (1218bh)', () => {
  it('element tables name exactly three kinds each, with the design column order', () => {
    expect(G.GemFire).toEqual({ homing: 0, doubleMissile: 1, giant: 2 });
    expect(G.GemWater).toEqual({ shards: 0, tidal: 1, bubble: 2 });
    expect(G.GemEarth).toEqual({ boulder: 0, skin: 1, quake: 2 });
    expect(G.GemAir).toEqual({ gust: 0, tailwind: 1, slipstream: 2 });
  });

  it('power-up length is 12 s at 50 Hz and per-round count equals kinds', () => {
    expect(G.GEM_BUFF_TICKS).toBe(12 * 50);
    expect(G.GEMS_PER_ROUND).toBe(G.GEM_KINDS);
  });

  it('every tick, pixel and count constant is a positive integer', () => {
    const ints = [G.GEM_BOX_PX, G.GEM_SPAWN_CLEAR_PX, G.GEM_SPACING_PX, G.GEM_EDGE_PX, G.GEM_REDRAWS, G.GEM_SHARD_COUNT, G.GEM_SHARD_GRACE_TICKS, G.GEM_TIDAL_TICKS, G.GEM_QUAKE_RADIUS_PX, G.GEM_QUAKE_STUN_TICKS, G.GEM_GUST_PULL_PX, G.GEM_SLIPSTREAM_EVERY];
    for (const n of ints) {
      expect(Number.isInteger(n)).toBe(true);
      expect(n >= 1).toBe(true);
    }
  });

  it('fallback gems are spaced at least GEM_SPACING_PX apart (squared distance, no hypot)', () => {
    const [a, b] = G.GEM_FALLBACK_SLOTS as readonly [readonly [number, number], readonly [number, number]];
    const dx = a[0] - b[0];
    const dy = a[1] - b[1];
    expect(dx * dx + dy * dy >= G.GEM_SPACING_PX * G.GEM_SPACING_PX).toBe(true);
    expect(Math.abs(dx) * 2 >= G.GEM_BOX_PX).toBe(true);
  });
});
