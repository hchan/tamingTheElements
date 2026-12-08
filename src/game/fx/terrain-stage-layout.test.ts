import { describe, expect, it } from 'vitest';
import {
  ATLAS_H, ATLAS_W, FG_BASE_Y, FG_COLORS, FG_COUNT, FG_MAX_H, FG_SPAN, foregroundTufts, foregroundX, CROWD_FRAMES, CROWD_H, CROWD_Y0, FAR_H, FLY_H, FLY_W, FLY_Y0, ROUSE_MS, WORLD_W,
  atlasFrames, crowdFrame, crowdHop, crowdIndex, farFrame, flyFrame, flyIndex, flyOffset, layerX,
} from './terrain-stage-layout';

describe('terrain-stage-layout atlas', () => {
  it('derives the atlas height from its bands', () => {
    expect(CROWD_Y0).toBe(4 * FAR_H);
    expect(FLY_Y0).toBe(CROWD_Y0 + 4 * CROWD_FRAMES * CROWD_H);
    expect(ATLAS_H).toBe(FLY_Y0 + FLY_H);
  });

  it('names frames by stage and index', () => {
    expect(farFrame(1)).toBe('far:1');
    expect(crowdFrame(2, 1)).toBe('crowd:2:1');
    expect(flyFrame(4, 0)).toBe('fly:4:0');
  });

  it('lists 4 x (1 far + 3 crowd + 2 fly) unique frames inside the atlas', () => {
    const f = atlasFrames();
    expect(f).toHaveLength(24);
    expect(new Set(f.map((r) => r.name)).size).toBe(24);
    for (const r of f) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(ATLAS_W);
      expect(r.y + r.h).toBeLessThanOrEqual(ATLAS_H);
    }
  });

  it('places specific frames at their rects', () => {
    const by = new Map(atlasFrames().map((r) => [r.name, r]));
    expect(by.get('far:3')).toEqual({ name: 'far:3', x: 0, y: 2 * FAR_H, w: ATLAS_W, h: FAR_H });
    expect(by.get('crowd:2:1')).toMatchObject({ y: CROWD_Y0 + 4 * CROWD_H, h: CROWD_H });
    expect(by.get('fly:4:1')).toEqual({ name: 'fly:4:1', x: 7 * FLY_W, y: FLY_Y0, w: FLY_W, h: FLY_H });
  });
});

describe('terrain-stage-layout parallax', () => {
  it('centres the atlas at rest and follows the pan by 1 - factor', () => {
    expect(layerX(WORLD_W / 2, 0.4)).toBe((WORLD_W - ATLAS_W) / 2);
    expect(layerX(WORLD_W / 2 + 100, 0.4)).toBeCloseTo((WORLD_W - ATLAS_W) / 2 + 60);
    expect(layerX(0, 1)).toBe((WORLD_W - ATLAS_W) / 2);
  });
});

describe('terrain-stage-layout crowd', () => {
  it('cycles frames at 200 ms, 100 ms when roused, 0 when still', () => {
    expect(crowdIndex(0, false)).toBe(0);
    expect(crowdIndex(200, false)).toBe(1);
    expect(crowdIndex(600, false)).toBe(0);
    expect(crowdIndex(100, false, true)).toBe(1);
    expect(crowdIndex(500, true, true)).toBe(0);
  });

  it('hops with a decaying bounce that ends at the rouse time', () => {
    expect(crowdHop(0, 'ko', false)).toBe(10);
    expect(crowdHop(120, 'ko', false)).toBe(0);
    expect(crowdHop(0, 'ko', true)).toBe(0);
    expect(crowdHop(-1, 'hit', false)).toBe(0);
    expect(crowdHop(ROUSE_MS.hit, 'hit', false)).toBe(0);
    expect(crowdHop(0, 'hit', false)).toBe(3);
    expect(crowdHop(0, 'super', false)).toBe(6);
  });
});

describe('terrain-stage-layout drifters', () => {
  it('is fixed at its start when still and wraps over the span otherwise', () => {
    expect(flyOffset(0, 0, true)).toBe(300);
    expect(flyOffset(99999, 0, true)).toBe(300);
    expect(flyOffset(0, 0, false)).toBe(300 - FLY_W);
    expect(flyOffset(1000, 0, false)).toBe(300 + 26 - FLY_W);
    expect(flyOffset(1000, 1, false)).toBe(1400 + 35 - FLY_W);
    for (const ms of [0, 5e4, 3e5]) {
      const o = flyOffset(ms, 2, false);
      expect(o).toBeGreaterThanOrEqual(-FLY_W);
      expect(o).toBeLessThan(ATLAS_W);
    }
  });

  it('flaps between two wing frames, 0 when still', () => {
    expect(flyIndex(0, 0, false)).toBe(0);
    expect(flyIndex(170, 0, false)).toBe(1);
    expect(flyIndex(0, 1, false)).toBe(1);
    expect(flyIndex(170, 1, true)).toBe(0);
  });
});

describe('terrain-stage-layout foreground', () => {
  it('gives FG_COUNT natural tufts per stage and none for stage 0 or beyond 4', () => {
    for (let s = 1; s <= 4; s++) expect(foregroundTufts(s)).toHaveLength(FG_COUNT);
    expect(foregroundTufts(0)).toEqual([]);
    expect(foregroundTufts(5)).toEqual([]);
  });

  it('is deterministic and differs per element', () => {
    expect(foregroundTufts(2)).toEqual(foregroundTufts(2));
    expect(foregroundTufts(1)).not.toEqual(foregroundTufts(2));
    expect(FG_COLORS).toHaveLength(4);
  });

  it('keeps every tuft inside the span and no taller than FG_MAX_H', () => {
    for (let s = 1; s <= 4; s++) {
      for (const t of foregroundTufts(s)) {
        expect(t.x).toBeGreaterThanOrEqual(-300);
        expect(t.x).toBeLessThanOrEqual(FG_SPAN);
        expect(t.h).toBeGreaterThan(0);
        expect(t.h).toBeLessThanOrEqual(FG_MAX_H);
        expect(t.w).toBeGreaterThan(0);
      }
    }
    expect(FG_BASE_Y).toBe(640);
  });

  it('bends air grass one way and builds earth rocks wider than its blades', () => {
    expect(foregroundTufts(4).every((t) => t.lean > 0)).toBe(true);
    const e = foregroundTufts(3);
    expect(e[0]?.w ?? 0).toBeGreaterThan(e[1]?.w ?? 99);
  });

  it('slides faster than the world: at rest 0, panned right it moves left', () => {
    expect(foregroundX(WORLD_W / 2)).toBeCloseTo(0);
    expect(foregroundX(WORLD_W / 2 + 100)).toBeCloseTo(-25);
  });
});
