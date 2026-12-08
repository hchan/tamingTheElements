import { describe, expect, it } from 'vitest';
import type { RenderCharacter, RenderProjectile } from '@core/index';
import { PoseClock } from './pose-layer-types';
import { PoseSlots } from './pose-slots';
import { PoseMelee } from './pose-melee';
import { resetPose } from './pose-math';
import { arcadePose, nearestCasterSlot, trackWalk, type ArcadeView, type WalkStep } from './pose-layer-steps';

const out = (): WalkStep => ({ dist: 0, ddx: 0, ddy: 0, walking: false, m: 0 });

describe('trackWalk', () => {
  it('first sight measures no distance, then a step is walking with an edge', () => {
    const s = new PoseSlots();
    const clk = new PoseClock();
    clk.dt = 20;
    const w = out();
    trackWalk(s, clk, 1, 100, 50, w);
    expect(w.dist).toBe(0);
    expect(w.walking).toBe(false);
    trackWalk(s, clk, 1, 103, 54, w);
    expect(w.dist).toBe(5);
    expect(w.ddx).toBe(3);
    expect(w.walking).toBe(true);
    expect(s.edge[1]).toBe(1);
    expect(s.phase[1]).toBe(5);
    expect(s.moving[1]).toBe(1);
    expect(w.m).toBeGreaterThan(0);
  });

  it('a teleport-sized jump counts as no distance', () => {
    const s = new PoseSlots();
    const clk = new PoseClock();
    clk.dt = 20;
    const w = out();
    trackWalk(s, clk, 0, 0, 0, w);
    trackWalk(s, clk, 0, 5000, 0, w);
    expect(w.dist).toBe(0);
    expect(w.walking).toBe(false);
  });
});

describe('nearestCasterSlot', () => {
  it('picks the nearest same-team seen slot, -1 when none', () => {
    const s = new PoseSlots();
    const proj = { team: 0, x: 100, y: 0 } as RenderProjectile;
    expect(nearestCasterSlot(s, proj)).toBe(-1);
    for (const [j, team, x] of [[0, 0, 400], [1, 0, 120], [2, 1, 100]] as const) {
      s.have[j] = 1;
      s.team[j] = team;
      s.lx[j] = x;
    }
    expect(nearestCasterSlot(s, proj)).toBe(1);
  });
});

describe('arcadePose', () => {
  it('guard squashes the pose and the event pose expires', () => {
    const s = new PoseSlots();
    const clk = new PoseClock();
    clk.dt = 1000;
    const abil = new PoseMelee(clk, { nearestCaster: () => -1, castFrom: () => undefined, dustAt: () => undefined });
    const fc = { victoryTeam: -1, victoryAt: 0 } as Parameters<typeof arcadePose>[3];
    const motion = { fxMs: 0, reduced: false, settleAt: 0, lunging: false, squeezeAt: 0, squeezeDir: 1, strikeAt: -1e9, strikeDir: 1 };
    const ar = { guarding: () => true } as unknown as ArcadeView;
    const p = resetPose({ sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, alpha: 1 });
    s.kind[0] = 1;
    s.kindAt[0] = 0;
    clk.animMs = 1e6;
    arcadePose(s, clk, abil, fc, motion, p, { id: 0, team: 0 } as RenderCharacter, 0, ar, out());
    expect(p.sy).toBeLessThan(1);
    expect(p.sx).toBeGreaterThan(1);
    expect(s.kind[0]).toBe(0);
    expect(motion.lunging).toBe(false);
  });
});
