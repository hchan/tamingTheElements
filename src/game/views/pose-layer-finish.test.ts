import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { FlashGate } from '../fx/flash-gate';
import { afterimages, liftShadow, placePose, proceduralIdle, type FinishCtx } from './pose-layer-finish';
import { AFTER_GAP_PX } from './pose-layer-consts';
import { PoseClock } from './pose-layer-types';
import { PoseDepthState } from './pose-depth-state';
import { PoseMelee } from './pose-melee';
import { PoseSlots } from './pose-slots';
import { follow, type Pose } from './pose-math';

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

describe('proceduralIdle', () => {
  const rest = (): Pose => ({ sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, alpha: 1 });

  it('eases the lean toward the heading target by follow(dt, 90) each call', () => {
    const clk = new PoseClock();
    clk.dt = 90;
    const s = new PoseSlots();
    const p = rest();
    const k = follow(90, 90);
    proceduralIdle(p, s, clk, 0, true, 0, 0, 1, 0); // heading 0 leans 4, full move, no blend
    expect(p.rot).toBeCloseTo(4 * k, 10);
    expect(s.lean[0]).toBeCloseTo(4 * k, 10);
    proceduralIdle(p, s, clk, 0, true, 0, 0, 1, 0);
    expect(p.rot).toBeCloseTo(4 * k + (4 - 4 * k) * k, 10);
  });

  it('adds a 0.4 face lean only when standing with an odd facing; walking skips it', () => {
    const clk = new PoseClock();
    clk.dt = 90;
    const k = follow(90, 90);
    const standing = rest();
    proceduralIdle(standing, new PoseSlots(), clk, 0, false, -1, 1, 1, 0); // no heading, face 1 leans 7
    expect(standing.rot).toBeCloseTo(7 * 0.4 * k, 10);
    const walking = rest();
    proceduralIdle(walking, new PoseSlots(), clk, 0, true, -1, 1, 1, 0);
    expect(walking.rot).toBe(0);
    const evenFace = rest();
    proceduralIdle(evenFace, new PoseSlots(), clk, 0, false, -1, 2, 1, 0);
    expect(evenFace.rot).toBe(0);
  });
});
