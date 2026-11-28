import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { ShakeDecay } from './pose-shake';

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
