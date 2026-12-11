import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { PoseSlots } from './pose-slots';
import { ShakeDecay } from './pose-shake';
import { SLOTS } from './pose-layer-types';

function sceneWith(fx: { isRunning: boolean; progress: number; x: number; y: number }): { scene: Phaser.Scene; set: () => [number, number] } {
  const intensity = {
    x: fx.x,
    y: fx.y,
    set(x: number, y: number) {
      this.x = x;
      this.y = y;
    },
  };
  const shakeEffect = {
    get isRunning() {
      return fx.isRunning;
    },
    get progress() {
      return fx.progress;
    },
    intensity,
  };
  return { scene: { cameras: { main: { shakeEffect } } } as unknown as Phaser.Scene, set: () => [intensity.x, intensity.y] };
}

describe('ShakeDecay', () => {
  it('leaves intensity alone while no shake runs', () => {
    const fx = { isRunning: false, progress: 0, x: 0.5, y: 0.25 };
    const { scene, set } = sceneWith(fx);
    new ShakeDecay().update(scene);
    expect(set()).toEqual([0.5, 0.25]);
  });

  it('decays intensity quadratically from the strength captured at the start', () => {
    const fx = { isRunning: true, progress: 0, x: 0.8, y: 0.4 };
    const { scene, set } = sceneWith(fx);
    const d = new ShakeDecay();
    d.update(scene);
    expect(set()).toEqual([0.8, 0.4]);
    fx.progress = 0.5;
    d.update(scene);
    expect(set()[0]).toBeCloseTo(0.2);
    expect(set()[1]).toBeCloseTo(0.1);
    fx.progress = 1;
    d.update(scene);
    expect(set()).toEqual([0, 0]);
  });

  it('recaptures the strength when a new shake starts after one ended', () => {
    const fx = { isRunning: true, progress: 0, x: 1, y: 1 };
    const { scene, set } = sceneWith(fx);
    const d = new ShakeDecay();
    d.update(scene);
    expect(set()).toEqual([1, 1]);
    fx.isRunning = false;
    d.update(scene);
    fx.isRunning = true;
    fx.progress = 0;
    const s2 = sceneWith(fx);
    s2.scene.cameras.main.shakeEffect.intensity.set(0.6, 0.6);
    d.update(s2.scene);
    expect(s2.set()).toEqual([0.6, 0.6]);
  });
});

describe('PoseSlots', () => {
  it('sizes every per-slot array to SLOTS (and base to 4 per slot)', () => {
    const p = new PoseSlots();
    expect(p.have.length).toBe(SLOTS);
    expect(p.lx.length).toBe(SLOTS);
    expect(p.base.length).toBe(SLOTS * 4);
    expect(p.spriteOf.length).toBe(SLOTS);
  });

  it('starts with the documented non-zero defaults', () => {
    const p = new PoseSlots();
    expect(p.team.every((v) => v === -1)).toBe(true);
    expect(p.backSide.every((v) => v === 1)).toBe(true);
    expect(p.mAlpha.every((v) => v === 1)).toBe(true);
    expect(p.spriteOf.every((v) => v === '')).toBe(true);
    expect(p.have.every((v) => v === 0)).toBe(true);
  });

  it('instances do not share storage', () => {
    const a = new PoseSlots();
    const b = new PoseSlots();
    a.lx[0] = 5;
    expect(b.lx[0]).toBe(0);
  });
});
