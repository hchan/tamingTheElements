import { describe, expect, it, vi } from 'vitest';
import { CHARACTERS } from '@core/index';
import type { ArenaLaunch } from '../scenes/launch';
import { addStandIn, lacksFighter, standInPlan, type StandInTextures } from './missing-art';

const id = (sprite: string): (typeof CHARACTERS)[number]['id'] => {
  const c = CHARACTERS.find((x) => x.sprite === sprite);
  if (!c) throw new Error(sprite);
  return c.id;
};
const match = { setup: { p1: [{ character: id('fiara'), xp: 0 }], p2: [{ character: id('treenoc'), xp: 0 }, { character: id('pax'), xp: 0 }] } } as unknown as ArenaLaunch;

describe('lacksFighter', () => {
  it('is true when any fighter of either side has no picture', () => {
    expect(lacksFighter(['map:fiara'], match, false)).toBe(true);
    expect(lacksFighter(['bg:fire', 'map:pax'], match, false)).toBe(true);
  });

  it('is false for a hero who is not in the match, for portraits, for other art and without a match', () => {
    expect(lacksFighter(['map:hyalia', 'map:fiaraLarge', 'sprite:fireball', 'bg:fire'], match, false)).toBe(false);
    expect(lacksFighter([], match, false)).toBe(false);
    expect(lacksFighter(['map:fiara'], false, false)).toBe(false);
    expect(lacksFighter(['map:fiara'], true, false)).toBe(false);
  });

  it('counts any hero on the board', () => {
    expect(lacksFighter(['map:hyalia'], false, true)).toBe(true);
    expect(lacksFighter(['sprite:fireball'], false, true)).toBe(false);
  });
});

describe('standInPlan', () => {
  it('covers every frame of a hero sheet', () => {
    const plan = standInPlan('map:fiara');
    expect(plan?.width).toBe(320);
    expect(plan?.height).toBe(80);
    expect(plan?.cells).toContainEqual([240, 0, 80, 80]);
  });

  it('is the one cell of an effect sprite', () => {
    expect(standInPlan('sprite:fireball')).toEqual({ width: 80, height: 50, cells: [[0, 0, 80, 50]] });
  });

  it.each(['sprite:impactFire', 'sprite:fireballLoop', 'map:fiaraLarge', 'bg:fire', 'actions', 'map:nobody'])('leaves %s out', (key) => {
    expect(standInPlan(key)).toBeUndefined();
  });
});

describe('addStandIn', () => {
  function textures() {
    const drawn = vi.fn();
    const refresh = vi.fn();
    const context = { beginPath: vi.fn(), ellipse: drawn, fill: vi.fn(), stroke: vi.fn() } as unknown as CanvasRenderingContext2D;
    return { createCanvas: vi.fn<StandInTextures['createCanvas']>(() => ({ context, refresh })), drawn, refresh };
  }

  it('draws one shape in each frame under the missing key', () => {
    const t = textures();
    addStandIn(t, 'map:fiara');
    expect(t.createCanvas).toHaveBeenCalledWith('map:fiara', 320, 80);
    expect(t.drawn).toHaveBeenCalledTimes(standInPlan('map:fiara')?.cells.length ?? 0);
    expect(t.refresh).toHaveBeenCalledTimes(1);
  });

  it('adds nothing for art that is left out', () => {
    const t = textures();
    addStandIn(t, 'bg:fire');
    expect(t.createCanvas).not.toHaveBeenCalled();
  });
});
