import { describe, expect, it } from 'vitest';
import * as G from './gems';

describe('gems audit 1218n', () => {
  it('pins gem tuning constants and effect ids', () => {
    expect([G.GEMS_ON, G.GEMS_PER_ROUND, G.GEM_KINDS, G.GEM_BOX_PX, G.GEM_SPAWN_CLEAR_PX, G.GEM_SPACING_PX, G.GEM_EDGE_PX, G.GEM_REDRAWS, G.GEM_BUFF_TICKS]).toEqual([true, 3, 3, 40, 160, 96, 48, 8, 600]);
    expect(G.GEM_FALLBACK_SLOTS).toEqual([[-240, 160], [0, 330]]);
    expect([G.GEM_HOMING_STEP_PX, G.GEM_DOUBLE_PM, G.GEM_GIANT_SCALE_PM, G.GEM_GIANT_HURTBOX_CAP_PM]).toEqual([0.5, 1700, 1700, 1500]);
    expect([G.GEM_SHARD_COUNT, G.GEM_SHARD_DAMAGE_PM, G.GEM_SHARD_SIZE_PM, G.GEM_SHARD_GRACE_TICKS, G.GEM_TIDAL_TICKS, G.GEM_TIDAL_SLOW_PM]).toEqual([3, 400, 500, 6, 100, 500]);
    expect([G.GEM_SKIN_PM, G.GEM_QUAKE_RADIUS_PX, G.GEM_QUAKE_STUN_TICKS, G.GEM_GUST_PULL_PX, G.GEM_TAILWIND_PM, G.GEM_SLIPSTREAM_EVERY]).toEqual([800, 140, 20, 60, 1150, 2]);
    expect(G.GemFire).toEqual({ homing: 0, doubleMissile: 1, giant: 2 });
    expect(G.GemWater).toEqual({ shards: 0, tidal: 1, bubble: 2 });
    expect(G.GemEarth).toEqual({ boulder: 0, skin: 1, quake: 2 });
    expect(G.GemAir).toEqual({ gust: 0, tailwind: 1, slipstream: 2 });
  });
});
