import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { ARCADE_P1_START_X, ARCADE_P2_START_X } from '@core/index';
import { PATCH_COLORS } from './terrain-fx';
import { drawRock, overlapsSpawn, propKind } from './terrain-props';
import { FLOOR_VEIL_ALPHA, FLOOR_VEIL_COLORS } from './terrain-tiles';
import { FLOOR_DEPTH } from './terrain-view-consts';

/** A graphics stand-in: every call chains and is recorded by name. */
function recorder(): { g: Phaser.GameObjects.Graphics; calls: string[] } {
  const calls: string[] = [];
  const g: unknown = new Proxy({}, { get: (_t, k: string) => (): unknown => { calls.push(k); return g; } });
  return { g: g as Phaser.GameObjects.Graphics, calls };
}

describe('earth props stay out of the spawn zones (qa r38)', () => {
  it('flags a footprint on either start column, in the fighters row', () => {
    expect(overlapsSpawn(ARCADE_P1_START_X - 20, 380, 100, 100)).toBe(true);
    expect(overlapsSpawn(ARCADE_P2_START_X + 10, 400, 90, 90)).toBe(true);
  });

  it('keeps props that are far above or below the fighters row', () => {
    expect(overlapsSpawn(960, 100, 100, 100)).toBe(false);
    expect(overlapsSpawn(ARCADE_P1_START_X, 210, 100, 60)).toBe(false);
    expect(overlapsSpawn(ARCADE_P1_START_X, 560, 100, 60)).toBe(false);
  });

  it('draws only flat rubble on a spawn footprint, never a boulder, crystal cluster or spire', () => {
    const spawn = recorder();
    drawRock(spawn.g, ARCADE_P1_START_X, 380, 110, 110, 0, false); // a squarish footprint at index 0 is a crystal elsewhere
    expect(spawn.calls).not.toContain('fillTriangle'); // every upright prop is built from triangles
    const field = recorder();
    drawRock(field.g, 960, 100, 110, 110, 0, false);
    expect(field.calls).toContain('fillPoints');
  });
});

describe('propKind', () => {
  it('tall gives a pillar, wide a boulder, square alternates crystal and boulder by index', () => {
    expect(propKind(40, 100, 0)).toBe('pillar');
    expect(propKind(40, 50, 1)).toBe('pillar');
    expect(propKind(100, 40, 0)).toBe('boulder');
    expect(propKind(50, 40, 1)).toBe('boulder');
    expect(propKind(50, 50, 0)).toBe('crystal');
    expect(propKind(50, 50, 1)).toBe('boulder');
    expect(propKind(50, 50, 2)).toBe('crystal');
  });
});

describe('floor layering and the other stages (idea earth-floor-patches-hard-to-see-1227)', () => {
  it('keeps the patch art under the hazard warnings (-0.65) and so under the fighters (0)', () => {
    expect(FLOOR_DEPTH).toBeLessThan(-0.65);
  });

  it('leaves fire, water and air patch colours and floor veils as they were', () => {
    expect([PATCH_COLORS[0], PATCH_COLORS[1], PATCH_COLORS[3]]).toEqual([0xff7a1a, 0x3aa0ff, 0xc8f0ff]);
    expect([FLOOR_VEIL_ALPHA[0], FLOOR_VEIL_ALPHA[1], FLOOR_VEIL_ALPHA[3]]).toEqual([0.14, 0.4, 0.6]);
    expect([FLOOR_VEIL_COLORS[0], FLOOR_VEIL_COLORS[1], FLOOR_VEIL_COLORS[3]]).toEqual([0x211716, 0x222c30, 0x22262e]);
  });
});
