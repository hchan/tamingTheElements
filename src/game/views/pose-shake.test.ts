import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { SHAKE_GRACE_MS, ShakeDecay, guardShake } from './pose-shake';

function fakeScene(): { scene: Phaser.Scene; fx: { isRunning: boolean; progress: number; intensity: { x: number; y: number; set(x: number, y: number): void } } } {
  const intensity = {
    x: 0.04,
    y: 0.02,
    set(x: number, y: number) {
      this.x = x;
      this.y = y;
    },
  };
  const fx = { isRunning: true, progress: 0, intensity };
  return { scene: { cameras: { main: { shakeEffect: fx } } } as unknown as Phaser.Scene, fx };
}

describe('ShakeDecay', () => {
  it('keeps the full strength at progress 0', () => {
    const { scene, fx } = fakeScene();
    new ShakeDecay().update(scene);
    expect(fx.intensity.x).toBeCloseTo(0.04);
    expect(fx.intensity.y).toBeCloseTo(0.02);
  });

  it('decays quadratically with progress from the captured start strength', () => {
    const { scene, fx } = fakeScene();
    const d = new ShakeDecay();
    d.update(scene);
    fx.progress = 0.5;
    d.update(scene);
    expect(fx.intensity.x).toBeCloseTo(0.04 * 0.25);
    fx.progress = 0.5; // same progress again must not compound the decay
    d.update(scene);
    expect(fx.intensity.x).toBeCloseTo(0.04 * 0.25);
    expect(fx.intensity.y).toBeCloseTo(0.02 * 0.25);
  });

  it('reaches zero at progress 1', () => {
    const { scene, fx } = fakeScene();
    const d = new ShakeDecay();
    d.update(scene);
    fx.progress = 1;
    d.update(scene);
    expect(fx.intensity.x).toBe(0);
  });

  it('leaves intensity alone when no shake runs, and recaptures on the next shake', () => {
    const { scene, fx } = fakeScene();
    const d = new ShakeDecay();
    d.update(scene);
    fx.isRunning = false;
    fx.intensity.set(0.1, 0.1);
    d.update(scene);
    expect(fx.intensity.x).toBe(0.1);
    fx.isRunning = true;
    fx.progress = 0;
    d.update(scene);
    expect(fx.intensity.x).toBeCloseTo(0.1);
  });
});

describe('guardShake (hard end of a stuck camera shake)', () => {
  const stuck = (): { isRunning: boolean; duration: number; resets: number; reset(): void } => ({
    isRunning: true,
    duration: 250,
    resets: 0,
    reset() {
      this.isRunning = false;
      this.resets++;
    },
  });

  it('ends a shake whose frame deltas never arrive once duration plus grace has passed on the wall clock', () => {
    const fx = stuck();
    expect(guardShake(fx, 1000)).toBe(true);
    expect(guardShake(fx, 1000 + 250 + SHAKE_GRACE_MS)).toBe(true);
    expect(guardShake(fx, 1000 + 250 + SHAKE_GRACE_MS + 1)).toBe(false);
    expect(fx.isRunning).toBe(false);
    expect(fx.resets).toBe(1);
  });

  it('times a later run from its own first sighting', () => {
    const fx = stuck();
    guardShake(fx, 0);
    fx.isRunning = false;
    expect(guardShake(fx, 5000)).toBe(false);
    fx.isRunning = true;
    expect(guardShake(fx, 20_000)).toBe(true);
    expect(fx.resets).toBe(0);
  });

  it('ShakeDecay.update cuts a stuck shake on the next frame after the deadline', () => {
    const { scene, fx } = fakeScene();
    const live = fx as unknown as { duration: number; reset(): void };
    live.duration = 100;
    live.reset = () => {
      fx.isRunning = false;
    };
    const d = new ShakeDecay();
    d.update(scene, 0);
    d.update(scene, 5000);
    expect(fx.isRunning).toBe(false);
  });
});
