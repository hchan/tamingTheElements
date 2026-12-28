// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  // Stub only what the Arena and its modules touch at import time.
  function Scene(): void {}
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: {}, Events: {}, Scenes: { Events: {} }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

import { Arena } from './Arena';

describe('Arena frame in a local two-player fight', () => {
  it('reads both players\' pads every frame, paused or not (Start on either one is seen)', () => {
    const nothing = (): void => undefined;
    const pool = { begin: nothing, end: nothing };
    const keyboard = { pollPad: vi.fn() };
    const second = { pollPad: vi.fn() };
    const arena = new Arena();
    Object.assign(arena, {
      driver: { frame: () => 0, isPaused: true, isPausedFor: () => true },
      view: { tick: 100, arcade: () => undefined, forEachCharacter: nothing, forEachProjectile: nothing, heroElement: () => 'fire', actionBar: () => undefined },
      pool,
      projPool: pool,
      game: { loop: { now: 0, delta: 16 } },
      draw: { samplePos: nothing, comboActive: [], smooth: { begin: nothing }, drawCharacter: nothing, drawProjectile: nothing, drawMelee: nothing },
      keyboard,
      second,
    });
    arena.update();
    expect(keyboard.pollPad).toHaveBeenCalledTimes(1);
    expect(second.pollPad).toHaveBeenCalledTimes(1);
  });
});
