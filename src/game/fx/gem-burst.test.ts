import { describe, expect, it } from 'vitest';
import { ELEMENT_DEBRIS, GEM_ELEMENTS, type GemElement } from './gem-shapes';
import { BURST_LIFE, BURST_SPECS, BURST_STILL_ALPHA, burstCount, gemBurst, shardOutline } from './gem-burst';

const PICKUP: Record<GemElement, number> = { fire: 10, water: 8, air: 7, earth: 12 };
const FIZZLE: Record<GemElement, number> = { fire: 5, water: 6, air: 4, earth: 7 };
const SHAPES: Record<GemElement, string> = { fire: 'grit,shard', water: 'drop', air: 'shard,wisp', earth: 'drop,grit,shard' };

describe('gem burst geometry', () => {
  it.each(GEM_ELEMENTS)('pins the counts for %s', (e) => {
    expect(burstCount(e, 'pickup')).toBe(PICKUP[e]);
    expect(burstCount(e, 'fizzle')).toBe(FIZZLE[e]);
    expect(gemBurst(e, 'pickup', 0, 0, 0, 1, false)).toHaveLength(PICKUP[e]);
    expect(gemBurst(e, 'fizzle', 0, 0, 0, 1, false)).toHaveLength(FIZZLE[e]);
  });

  it('uses a different shape set per element, debris only', () => {
    const sets = GEM_ELEMENTS.map((e) => [...BURST_SPECS[e].shapes].sort().join(','));
    expect(new Set(sets).size).toBe(4);
    for (const e of GEM_ELEMENTS) {
      expect([...BURST_SPECS[e].shapes].sort().join(',')).toBe(SHAPES[e]);
      expect(BURST_SPECS[e].shapes[0]).toBe(ELEMENT_DEBRIS[e][0]);
      expect(gemBurst(e, 'pickup', 0, 0, 5, 1, false)[0]?.shape).toBe(ELEMENT_DEBRIS[e][0]);
    }
  });

  it('is deterministic and seed-dependent', () => {
    const a = gemBurst('earth', 'pickup', 10, 20, 9, 3, false);
    expect(gemBurst('earth', 'pickup', 10, 20, 9, 3, false)).toEqual(a);
    expect(gemBurst('earth', 'pickup', 10, 20, 9, 4, false)).not.toEqual(a);
  });

  it('is empty outside the life window and fades out', () => {
    expect(gemBurst('fire', 'pickup', 0, 0, -1, 1, false)).toEqual([]);
    expect(gemBurst('fire', 'pickup', 0, 0, BURST_LIFE.pickup + 1, 1, false)).toEqual([]);
    for (const s of gemBurst('fire', 'fizzle', 0, 0, BURST_LIFE.fizzle, 1, false)) expect(s.a).toBeLessThan(0.01);
  });

  it('holds one still frame under reduced motion', () => {
    for (const e of GEM_ELEMENTS) {
      const f0 = gemBurst(e, 'pickup', 7, 8, 0, 1, true);
      expect(f0).toHaveLength(1);
      expect(gemBurst(e, 'pickup', 7, 8, 20, 1, true)).toEqual(f0);
      expect(f0[0]?.a).toBe(BURST_STILL_ALPHA);
      expect(f0[0]?.x).toBe(7);
    }
  });

  it('gives a closed outline per shard', () => {
    const s = gemBurst('water', 'pickup', 0, 0, 4, 1, false)[0];
    expect(s && shardOutline(s)).toHaveLength(7);
  });
});
