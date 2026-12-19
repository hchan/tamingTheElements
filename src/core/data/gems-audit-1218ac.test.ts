import { describe, expect, it } from 'vitest';
import * as G from './gems';

describe('gems audit 1218ac', () => {
  it('pins the permille scales to their design values', () => {
    expect([G.GEM_DOUBLE_PM, G.GEM_GIANT_SCALE_PM, G.GEM_GIANT_HURTBOX_CAP_PM]).toEqual([1700, 1700, 1500]);
    expect([G.GEM_SHARD_DAMAGE_PM, G.GEM_SHARD_SIZE_PM, G.GEM_SKIN_PM, G.GEM_TAILWIND_PM, G.GEM_TIDAL_SLOW_PM]).toEqual([400, 500, 800, 1150, 500]);
  });

  it('pins counts, ticks and radii of the effects', () => {
    expect([G.GEM_SHARD_COUNT, G.GEM_SHARD_GRACE_TICKS, G.GEM_TIDAL_TICKS, G.GEM_QUAKE_STUN_TICKS, G.GEM_SLIPSTREAM_EVERY]).toEqual([3, 6, 100, 20, 2]);
    expect([G.GEM_QUAKE_RADIUS_PX, G.GEM_GUST_PULL_PX, G.GEM_HOMING_STEP_PX, G.GEM_REDRAWS]).toEqual([140, 60, 0.5, 8]);
  });

  it('pins placement and fallback slots exactly', () => {
    expect([G.GEM_BOX_PX, G.GEM_SPAWN_CLEAR_PX, G.GEM_SPACING_PX, G.GEM_EDGE_PX]).toEqual([40, 160, 96, 48]);
    expect(G.GEM_FALLBACK_SLOTS).toEqual([[-240, 160], [0, 330]]);
  });

  it('maps each power kind name to its column index', () => {
    expect(G.GemFire).toEqual({ homing: 0, doubleMissile: 1, giant: 2 });
    expect(G.GemWater).toEqual({ shards: 0, tidal: 1, bubble: 2 });
    expect(G.GemEarth).toEqual({ boulder: 0, skin: 1, quake: 2 });
    expect(G.GemAir).toEqual({ gust: 0, tailwind: 1, slipstream: 2 });
  });
});
