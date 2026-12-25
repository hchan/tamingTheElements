// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
vi.mock('phaser', () => {
  // Stub only what phaser-config and the scene modules touch at import time.
  function Scene(): void {}
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: {}, Events: {}, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

import Phaser from 'phaser';
import { Arena } from '../scenes/Arena';
import { Boot } from '../scenes/Boot';
import { Board } from '../scenes/Board';
import { Cinematic } from '../scenes/Cinematic';
import { Hud } from '../scenes/Hud';
import { Preload } from '../scenes/Preload';
import { createGameConfig, endFullscreenWithGame, LOGICAL_HEIGHT, LOGICAL_WIDTH } from './phaser-config';

describe('createGameConfig', () => {
  it('sizes the backing store to the logical 1280x720 times the resolution', () => {
    for (const res of [1, 2, 3]) {
      const cfg = createGameConfig(document.body, res);
      expect(cfg.width).toBe(LOGICAL_WIDTH * res);
      expect(cfg.height).toBe(LOGICAL_HEIGHT * res);
    }
  });

  it('is WebGL, keeps art unrounded and skips the template banner and context menu', () => {
    const cfg = createGameConfig(document.body, 1);
    expect(cfg.type).toBe(Phaser.WEBGL);
    expect(cfg.roundPixels).toBe(false);
    expect(cfg.banner).toBe(false);
    expect(cfg.disableContextMenu).toBe(true);
    expect(cfg.parent).toBe(document.body);
  });

  it('uses FIT scaling (letterboxed, never cropped) centred on both axes', () => {
    const cfg = createGameConfig(document.body, 1);
    const scale = cfg.scale as { mode: number; autoCenter: number };
    expect(scale.mode).toBe(Phaser.Scale.FIT);
    expect(scale.autoCenter).toBe(Phaser.Scale.CENTER_BOTH);
  });

  it('makes the whole page fullscreen, so the pause dialog, prompts and hints stay on screen', () => {
    const cfg = createGameConfig(document.body, 1);
    const scale = cfg.scale as { fullscreenTarget?: unknown };
    // Without a target Phaser wraps only the canvas, and nothing outside that wrapper is drawn in fullscreen.
    expect(scale.fullscreenTarget).toBe(document.documentElement);
  });

  it('leaves fullscreen when the game is destroyed, as leaving a fight always has', () => {
    const exit = vi.fn(() => Promise.resolve());
    const run = (fullscreenElement: Element | null): number => {
      exit.mockClear();
      let destroy = (): void => undefined;
      endFullscreenWithGame({ once: (_e: string, f: () => void) => { destroy = f; } } as never, { documentElement: document.documentElement, fullscreenElement, exitFullscreen: exit });
      destroy();
      return exit.mock.calls.length;
    };
    expect(run(document.documentElement)).toBe(1);
    expect(run(null)).toBe(0);
    expect(run(document.body)).toBe(0);
  });

  it('boots first and registers Preload, Arena, Hud, Cinematic and Board in that order', () => {
    const cfg = createGameConfig(document.body, 1);
    expect(cfg.scene).toEqual([Boot, Preload, Arena, Hud, Cinematic, Board]);
  });

  it('does not autostart Board: Boot is the only first scene', () => {
    const scenes = createGameConfig(document.body, 1).scene as unknown[];
    expect(scenes[0]).toBe(Boot);
    expect(scenes.indexOf(Board)).toBeGreaterThan(0);
  });
});
