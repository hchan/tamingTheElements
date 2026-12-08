import { describe, expect, it } from 'vitest';
import type { RenderProjectile } from '@core/index';
import { PoseMelee, type MeleeHost } from './pose-melee';
import { PoseClock, SLOTS } from './pose-layer-types';

const proj = (id: number, sprite: string): RenderProjectile => ({ id, sprite }) as unknown as RenderProjectile;

function setup(caster = 3) {
  const clk = new PoseClock();
  const log: string[] = [];
  const host: MeleeHost = {
    nearestCaster: () => caster,
    castFrom: (b) => log.push('cast' + String(b)),
    dustAt: (s) => log.push('dust' + String(s)),
  };
  return { clk, log, melee: new PoseMelee(clk, host) };
}

describe('PoseMelee', () => {
  it('a first-seen lunge box casts, starts the lunge and puffs dust once', () => {
    const { melee, log } = setup();
    melee.update(proj(5, 'tuskGore'));
    melee.update(proj(5, 'tuskGore'));
    expect(log).toEqual(['cast3', 'dust3']);
    expect(melee.lungeOn[3]).toBe(1);
    expect(melee.lungeAcc[3]).toBe(0);
  });

  it('a lunge box not seen next frame ends: dust, settle on the fx clock', () => {
    const { melee, log, clk } = setup();
    melee.update(proj(5, 'stoop'));
    clk.frameNo = 1;
    clk.fxMs = 123;
    melee.endFrame();
    expect(melee.lungeOn[3]).toBe(0);
    expect(melee.settleAt[3]).toBe(123);
    expect(log).toEqual(['cast3', 'dust3', 'dust3']);
  });

  it('a box seen this frame survives endFrame', () => {
    const { melee, clk } = setup();
    melee.update(proj(5, 'tuskGore'));
    melee.endFrame();
    expect(melee.lungeOn[3]).toBe(1);
    clk.frameNo = 1;
    melee.update(proj(5, 'tuskGore'));
    melee.endFrame();
    expect(melee.lungeOn[3]).toBe(1);
  });

  it('a non-lunge smooth kind sets settleAt at the cast and never lunges', () => {
    const { melee, log, clk } = setup();
    clk.fxMs = 77;
    melee.update(proj(9, 'groundShock'));
    expect(melee.settleAt[3]).toBe(77);
    expect(melee.lungeOn[3]).toBe(0);
    clk.frameNo = 1;
    melee.endFrame();
    expect(log).toEqual(['cast3']);
  });

  it('an unsmoothed sprite casts but touches no smoothing state', () => {
    const { melee, log } = setup();
    melee.update(proj(1, 'noSuchSprite'));
    expect(log).toEqual(['cast3']);
    expect(melee.settleAt[3]).toBe(-1e9);
    expect(melee.lungeOn[3]).toBe(0);
  });

  it('no caster found (-1): no cue, no state, and ending is safe', () => {
    const { melee, log, clk } = setup(-1);
    melee.update(proj(5, 'tuskGore'));
    clk.frameNo = 1;
    melee.endFrame();
    expect(log).toEqual([]);
    expect(melee.lungeOn.every((v) => v === 0)).toBe(true);
  });

  it('id reuse in one frame ends the old lunge before the new box casts', () => {
    const { melee, log } = setup();
    melee.update(proj(5, 'tuskGore'));
    melee.update(proj(5 + SLOTS, 'tuskGore')); // same slot, new id
    expect(log).toEqual(['cast3', 'dust3', 'dust3', 'cast3', 'dust3']);
    expect(melee.lungeOn[3]).toBe(1);
  });

  it('smoothing arrays start at their sentinels', () => {
    const { melee } = setup();
    expect(melee.hurriAt[0]).toBe(-1e9);
    expect(melee.squeezeDir[0]).toBe(1);
    expect(melee.strikeDir[SLOTS - 1]).toBe(1);
  });
});
