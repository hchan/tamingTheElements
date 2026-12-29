import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { ARENA_MAX_TEXTURE_UNITS, cameraArenaView, limitTextureBatch, mountStageMusic } from './arena-setup';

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

describe('mountStageMusic', () => {
  const view = (el: string | undefined): never => ({ heroElement: () => el, arcade: () => undefined }) as never;
  const arenaAudio = (): never => ({ audio: { ctx: {}, buses: { music: {} }, muted: false, isUnlocked: true } }) as never;

  it('is undefined without audio or a scored stage, and registers no cleanup', () => {
    const cleanups: (() => void)[] = [];
    expect(mountStageMusic(undefined, view('fire'), cleanups)).toBeUndefined();
    expect(mountStageMusic(arenaAudio(), view(undefined), cleanups)).toBeUndefined();
    expect(cleanups).toHaveLength(0);
  });

  it('registers a cleanup that disposes the music; later ticks do nothing', () => {
    const cleanups: (() => void)[] = [];
    const music = mountStageMusic(arenaAudio(), view('fire'), cleanups);
    expect(music).toHaveProperty('tick');
    expect(cleanups).toHaveLength(1);
    cleanups[0]?.();
    expect(() => {
      music?.tick();
    }).not.toThrow();
  });

  it('plays notes on the music bus while mounted and nothing after the cleanup runs', () => {
    const param = { value: 0, setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined };
    const node = (): object => ({ connect: () => undefined, disconnect: () => undefined, frequency: param, gain: param });
    let made = 0;
    const clock = { t: 0 };
    const ctx = {
      get currentTime(): number { return clock.t; },
      createGain: node,
      createOscillator: () => { made += 1; return { ...node(), start: () => undefined, stop: () => undefined }; },
    };
    const audio = { audio: { ctx, buses: { music: {} }, muted: false, isUnlocked: true } } as never;
    const cleanups: (() => void)[] = [];
    const music = mountStageMusic(audio, view('water'), cleanups);
    music?.tick();
    clock.t = 30;
    music?.tick();
    expect(made).toBeGreaterThan(0);
    const before = made;
    cleanups[0]?.();
    clock.t = 60;
    music?.tick();
    expect(made).toBe(before);
  });
});
