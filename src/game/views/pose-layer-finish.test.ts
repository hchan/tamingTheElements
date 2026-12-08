import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { FlashGate } from '../fx/flash-gate';
import { afterimages, liftShadow, placePose, type FinishCtx } from './pose-layer-finish';
import { AFTER_GAP_PX } from './pose-layer-consts';
import { PoseClock } from './pose-layer-types';
import { PoseDepthState } from './pose-depth-state';
import { PoseMelee } from './pose-melee';
import { PoseSlots } from './pose-slots';
import type { Pose } from './pose-math';

function ctx() {
  const clk = new PoseClock();
  clk.arcade = true;
  const afterimage = vi.fn();
  const abil = new PoseMelee(clk, { nearestCaster: () => 0, castFrom: () => undefined, dustAt: () => undefined });
  const f: FinishCtx = {
    s: new PoseSlots(), clk, abil, depth: new PoseDepthState(clk), vfx: { afterimage }, echoGate: new FlashGate(),
    shadowOut: { dx: 0, dy: 0, scaleMul: 1, alphaMul: 1 },
  };
  return { f, afterimage };
}

const img = (): Phaser.GameObjects.Image => ({ rotation: 0.5, setRotation: vi.fn() }) as unknown as Phaser.GameObjects.Image;

describe('placePose', () => {
  it('returns false and clears a stray rotation for the rest pose', () => {
    const setRotation = vi.fn();
    const i = { rotation: 0.5, setRotation } as unknown as Phaser.GameObjects.Image;
    const rest: Pose = { sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, alpha: 1 };
    expect(placePose(i, 0, 0, rest)).toBe(false);
    expect(setRotation).toHaveBeenCalledWith(0);
  });
});

describe('afterimages', () => {
  it('drops a lunge afterimage once the walked distance passes the gap, then resets', () => {
    const { f, afterimage } = ctx();
    f.abil.lungeOn[0] = 1;
    afterimages(f, img(), 0, 'x', undefined, AFTER_GAP_PX - 1, true, 0, 1);
    expect(afterimage).not.toHaveBeenCalled();
    afterimages(f, img(), 0, 'x', undefined, 1, true, 0, 2);
    expect(afterimage).toHaveBeenCalledTimes(1);
    expect(f.abil.lungeAcc[0]).toBe(0);
  });

  it('does nothing outside Arcade', () => {
    const { f, afterimage } = ctx();
    f.clk.arcade = false;
    f.abil.lungeOn[0] = 1;
    afterimages(f, img(), 0, 'x', undefined, AFTER_GAP_PX * 2, true, 1, 1);
    expect(afterimage).not.toHaveBeenCalled();
  });
});

describe('liftShadow', () => {
  it('leaves the shadow alone while the character is on the ground', () => {
    const { f } = ctx();
    let calls = 0;
    const v = { shadowPose: (): void => { calls++; } };
    liftShadow(f, 0, 100, v);
    expect(calls).toBe(0);
    f.depth.z[0] = 0.5;
    liftShadow(f, 0, 100, v);
    expect(calls).toBe(1);
  });
});
