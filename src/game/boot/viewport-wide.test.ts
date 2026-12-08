import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { enableWideView, wideViewWidth } from './viewport';

type Handler = () => void;

/** A minimal scene: a 1920x1080 base game (res 1.5), a mutable parent box, and recorded scale/scene listeners. */
function fakeScene(
  parent: { width: number; height: number },
  size = { width: 1920, height: 1080 },
) {
  const scaleHandlers = new Map<string, Set<Handler>>();
  const sceneOnce = new Map<string, Handler>();
  const scale = {
    parentSize: parent,
    width: size.width,
    height: size.height,
    on: vi.fn((ev: string, fn: Handler) => {
      const set = scaleHandlers.get(ev) ?? new Set<Handler>();
      set.add(fn);
      scaleHandlers.set(ev, set);
    }),
    off: vi.fn((ev: string, fn: Handler) => {
      scaleHandlers.get(ev)?.delete(fn);
    }),
    setGameSize: vi.fn((w: number, h: number) => {
      scale.width = w;
      scale.height = h;
    }),
  };
  const scene = {
    game: { config: { width: 1920, height: 1080 } },
    scale,
    events: { once: vi.fn((ev: string, fn: Handler) => void sceneOnce.set(ev, fn)) },
  } as unknown as Phaser.Scene;
  return {
    scene,
    scale,
    resizeCount: (): number => scaleHandlers.get('resize')?.size ?? 0,
    emitResize: (): void => {
      scaleHandlers.get('resize')?.forEach((fn) => {
        fn();
      });
    },
    emitScene: (ev: string): void => sceneOnce.get(ev)?.(),
  };
}

describe('enableWideView', () => {
  it('sizes the game at once to the wide width times the resolution, at the base height', () => {
    const f = fakeScene({ width: 2000, height: 1000 });
    enableWideView(f.scene, 1600);
    expect(f.scale.setGameSize).toHaveBeenCalledTimes(1);
    expect(f.scale.setGameSize).toHaveBeenCalledWith(
      Math.round(wideViewWidth(2000, 1000, 1600) * 1.5),
      1080,
    );
    expect(f.scale.setGameSize).toHaveBeenCalledWith(2160, 1080);
  });

  it('does not resize when the game already has the wide size', () => {
    const f = fakeScene({ width: 1600, height: 900 });
    enableWideView(f.scene, 1600);
    expect(f.scale.setGameSize).not.toHaveBeenCalled();
  });

  it('refits on a resize event', () => {
    const parent = { width: 2000, height: 1000 };
    const f = fakeScene(parent);
    enableWideView(f.scene, 1600);
    parent.width = 1800;
    f.emitResize();
    expect(f.scale.setGameSize).toHaveBeenLastCalledWith(
      Math.round(wideViewWidth(1800, 1000, 1600) * 1.5),
      1080,
    );
    expect(f.scale.width).toBe(Math.round(wideViewWidth(1800, 1000, 1600) * 1.5));
  });

  it('returns an off that unhooks the resize listener', () => {
    const parent = { width: 2000, height: 1000 };
    const f = fakeScene(parent);
    const off = enableWideView(f.scene, 1600);
    expect(f.resizeCount()).toBe(1);
    off();
    expect(f.resizeCount()).toBe(0);
    const calls = f.scale.setGameSize.mock.calls.length;
    parent.width = 1700;
    f.emitResize();
    expect(f.scale.setGameSize.mock.calls.length).toBe(calls);
  });

  it('on shutdown unhooks and restores the base size when the height differs', () => {
    const f = fakeScene({ width: 2000, height: 1000 });
    enableWideView(f.scene, 1600);
    f.scale.height = 1500;
    f.scale.setGameSize.mockClear();
    f.emitScene('shutdown');
    expect(f.resizeCount()).toBe(0);
    expect(f.scale.setGameSize).toHaveBeenCalledWith(1920, 1080);
  });

  it('on shutdown keeps a wide view whose height is the base height', () => {
    const f = fakeScene({ width: 2000, height: 1000 });
    enableWideView(f.scene, 1600);
    f.scale.setGameSize.mockClear();
    f.emitScene('shutdown');
    expect(f.scale.setGameSize).not.toHaveBeenCalled();
  });

  it('on destroy unhooks the resize listener', () => {
    const f = fakeScene({ width: 2000, height: 1000 });
    enableWideView(f.scene, 1600);
    f.emitScene('destroy');
    expect(f.resizeCount()).toBe(0);
  });
});
