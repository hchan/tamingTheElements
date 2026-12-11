import type Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { scanFrameOpaque } from './opaque-scan';
import { frameOpaque } from './opaque-span';

interface FakeFrame {
  readonly width: number;
  readonly customData: Record<string, unknown>;
}

const RECTS = [
  { name: 'a', rect: { x: 0, y: 0, w: 10, h: 4 } },
  { name: 'b', rect: { x: 10, y: 0, w: 10, h: 4 } },
];

function makeScene(srcWidth: number): { scene: Phaser.Scene; frames: Record<string, FakeFrame> } {
  const frames: Record<string, FakeFrame> = { a: { width: 10, customData: {} }, b: { width: 10, customData: {} } };
  const tex = { getSourceImage: () => ({ width: srcWidth, height: 4 }), get: (n: string) => frames[n] };
  return { scene: { textures: { get: () => tex } } as unknown as Phaser.Scene, frames };
}

/** Stubs `document` with a canvas whose context paints opaque columns 3..4 of every block. */
function stubDocument(ctx: unknown): void {
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
}

function okCtx(drawImage: () => void = () => undefined): unknown {
  return {
    clearRect: () => undefined,
    drawImage,
    getImageData: (_x: number, _y: number, w: number, h: number) => {
      const data = new Uint8Array(w * h * 4);
      for (const x of [3, 4]) data[(1 * w + x) * 4 + 3] = 255;
      return { data };
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('scanFrameOpaque', () => {
  it('returns without touching the scene when document is undefined', () => {
    vi.stubGlobal('document', undefined);
    const get = vi.fn();
    scanFrameOpaque({ textures: { get } } as unknown as Phaser.Scene, 'k', RECTS);
    expect(get).not.toHaveBeenCalled();
  });

  it('leaves frames unmeasured when the source image width is 0', () => {
    const create = vi.fn();
    vi.stubGlobal('document', { createElement: create });
    const { scene, frames } = makeScene(0);
    scanFrameOpaque(scene, 'k', RECTS);
    expect(create).not.toHaveBeenCalled();
    expect(frameOpaque(frames.a as FakeFrame)).toBeUndefined();
  });

  it('leaves frames unmeasured when getContext returns null', () => {
    stubDocument(null);
    const { scene, frames } = makeScene(20);
    scanFrameOpaque(scene, 'k', RECTS);
    expect(frameOpaque(frames.a as FakeFrame)).toBeUndefined();
    expect(frameOpaque(frames.b as FakeFrame)).toBeUndefined();
  });

  it('swallows a throwing drawImage', () => {
    stubDocument(okCtx(() => { throw new Error('tainted'); }));
    const { scene, frames } = makeScene(20);
    expect(() => {
      scanFrameOpaque(scene, 'k', RECTS);
    }).not.toThrow();
    expect(frameOpaque(frames.a as FakeFrame)).toBeUndefined();
  });

  it('records the opaque columns once per frame', () => {
    const draw = vi.fn();
    stubDocument(okCtx(draw));
    const { scene, frames } = makeScene(20);
    scanFrameOpaque(scene, 'k', RECTS);
    expect(draw).toHaveBeenCalledTimes(2);
    expect(frameOpaque(frames.a as FakeFrame)).toEqual([3, 5]);
    expect(frameOpaque(frames.b as FakeFrame)).toEqual([3, 5]);
  });
});
