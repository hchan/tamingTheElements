// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  // Stub only what the Arena and its modules touch at import time.
  function Scene(): void {}
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: {}, Events: {}, Scenes: { Events: {} }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

vi.mock('./arena-setup', () => ({ createSceneAudio: () => undefined, mountStageMusic: () => undefined }));

import { FixedStepDriver } from '../loop/fixed-step-driver';
import { Arena } from './Arena';

interface Mountable {
  mountInputAndAudio(world: unknown, view: unknown, arcade: boolean, driver: FixedStepDriver, isPlayback: boolean): void;
}

describe('Arena and a lost graphics context', () => {
  it('holds an offline fight while the picture is gone, and lets go when the Arena is torn down', () => {
    const canvas = document.createElement('canvas');
    const arena = new Arena();
    Object.assign(arena, { game: { canvas }, events: { off: vi.fn() }, registry: { remove: vi.fn() } });
    const driver = new FixedStepDriver({ tick: () => undefined, now: () => 0 });
    (arena as unknown as Mountable).mountInputAndAudio({}, {}, false, driver, false);
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(driver.isPaused).toBe(true);
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(driver.isPaused).toBe(false);
    (arena as unknown as { shutdownHandler: () => void }).shutdownHandler();
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(driver.isPaused).toBe(false);
  });
});
