import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { createStreakLayer } from './hit-streak-view';
import { STREAKS_BY_STRENGTH, STREAK_MS } from './hit-feel';
import { readHitFx } from './fx-probe';

type Listener = (time: number, delta: number) => void;

/** A fake scene that only records the update listeners (the layer's draw calls are no-ops here; counts come from the probe). */
function fakeScene(): { scene: Phaser.Scene; update: (ms: number) => void } {
  const listeners: Listener[] = [];
  const gfx = new Proxy({}, { get: () => () => gfx }) as unknown as Record<string, unknown>;
  const scene = {
    add: { graphics: () => gfx },
    events: { on: (_e: string, f: Listener) => { listeners.push(f); }, off: () => undefined, once: () => undefined },
  } as unknown as Phaser.Scene;
  return { scene, update: (ms) => { for (const f of listeners) f(0, ms); } };
}

/**
 * Logic of tests/e2e/headless-fixed-tick-shots.spec.ts "streak fan ... aged frames": while the sim is paused the fan ages on real
 * frames (ageFx), so a later hit's fan outlives an earlier one's and the count thins, then reaches 0.
 */
describe('hit streak fan aging', () => {
  it('thins as the oldest fan expires, then reaches none, and a light hit still throws a fan', () => {
    const { scene, update } = fakeScene();
    const layer = createStreakLayer(scene, () => false);
    layer.spawn(0, 0, 1, 0xff8844, 3);
    update(STREAK_MS / 2);
    layer.spawn(0, 0, 1, 0xff8844, 3);
    const fan = readHitFx(scene).streaks;
    expect(fan).toBe(STREAKS_BY_STRENGTH[3] * 2);
    update(STREAK_MS / 2 + 10); // the first fan is past STREAK_MS, the second is half way
    const thin = readHitFx(scene).streaks;
    expect(thin).toBe(STREAKS_BY_STRENGTH[3]);
    expect(thin).toBeLessThan(fan);
    update(STREAK_MS);
    expect(readHitFx(scene).streaks).toBe(0);
    layer.spawn(0, 0, 1, 0x66aaff, 0);
    expect(readHitFx(scene).streaks).toBe(STREAKS_BY_STRENGTH[0]);
  });
});
