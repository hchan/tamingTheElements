import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { ARENA_MAX_TEXTURE_UNITS, cameraArenaView, limitTextureBatch } from './arena-setup';

const sceneWithCamera = (c: { width: number; height: number; zoom: number; scrollX: number; scrollY: number }): Phaser.Scene =>
  ({ cameras: { main: c } }) as unknown as Phaser.Scene;

describe('cameraArenaView', () => {
  it('is the whole camera at zoom 1', () => {
    const v = cameraArenaView(sceneWithCamera({ width: 800, height: 600, zoom: 1, scrollX: 0, scrollY: 0 }));
    expect(v).toEqual({ x: 0, y: 0, w: 800, h: 600 });
  });

  it('shrinks around the camera centre when zoomed in', () => {
    const v = cameraArenaView(sceneWithCamera({ width: 800, height: 600, zoom: 2, scrollX: 0, scrollY: 0 }));
    expect(v).toEqual({ x: 200, y: 150, w: 400, h: 300 });
  });

  it('follows the scroll offset', () => {
    const v = cameraArenaView(sceneWithCamera({ width: 800, height: 600, zoom: 2, scrollX: 100, scrollY: -50 }));
    expect(v).toEqual({ x: 300, y: 100, w: 400, h: 300 });
  });
});

describe('limitTextureBatch', () => {
  it('caps parallel texture units when the renderer supports it', () => {
    const calls: number[] = [];
    const scene = { game: { renderer: { renderNodes: { setMaxParallelTextureUnits: (n: number) => calls.push(n) } } } } as unknown as Phaser.Scene;
    limitTextureBatch(scene);
    expect(calls).toEqual([ARENA_MAX_TEXTURE_UNITS]);
  });

  it('is a no-op on the Canvas renderer', () => {
    const scene = { game: { renderer: {} } } as unknown as Phaser.Scene;
    expect(() => {
      limitTextureBatch(scene);
    }).not.toThrow();
  });
});
