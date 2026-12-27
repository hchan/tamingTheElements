import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { HYPER_BANNER_MS, hyperBannerFrame, hyperBannerText } from './hyper-banner-view';
import { createPhaserFxSink } from './phaser-fx-sink';

function fakeScene() {
  const handlers = new Map<string, Array<(...a: number[]) => void>>();
  const texts: Array<{ text: string; visible: boolean; alpha: number; scale: number; x: number; y: number }> = [];
  const scene = {
    events: {
      on: (e: string, f: () => void) => handlers.set(e, [...(handlers.get(e) ?? []), f]),
      once: (e: string, f: () => void) => handlers.set(e, [...(handlers.get(e) ?? []), f]),
      off: (e: string, f: () => void) => handlers.set(e, (handlers.get(e) ?? []).filter((h) => h !== f)),
    },
    add: {
      text: () => {
        const t = { text: '', visible: true, alpha: 1, scale: 1, x: 0, y: 0 };
        texts.push(t);
        const o: Record<string, unknown> = {
          get text() { return t.text; },
          setOrigin: () => o,
          setDepth: () => o,
          setText: (s: string) => { t.text = s; return o; },
          setVisible: (v: boolean) => { t.visible = v; return o; },
          setAlpha: (a: number) => { t.alpha = a; return o; },
          setScale: (s: number) => { t.scale = s; return o; },
          setPosition: (x: number, y: number) => { t.x = x; t.y = y; return o; },
        };
        return o;
      },
    },
    scale: { width: 1280, height: 720 },
    cameras: { main: { scrollX: 0, scrollY: 0, width: 1280, height: 720, zoom: 1, shake: () => undefined } },
  };
  return { scene: scene as unknown as Phaser.Scene, handlers, texts };
}

const sinkOf = (scene: Phaser.Scene, paused = false, reduced = false) =>
  createPhaserFxSink(scene, () => undefined, () => undefined, () => paused, () => 0, undefined, () => false, () => undefined, () => reduced);

describe('createPhaserFxSink banner (delayed-hyper S5 counter)', () => {
  it('exposes banner and draws the label low-centre, then clears it after its life', () => {
    const { scene, handlers, texts } = fakeScene();
    const sink = sinkOf(scene);
    expect(typeof sink.banner).toBe('function');
    sink.banner?.('TEAM HYPER');
    expect(texts).toHaveLength(1);
    expect(texts[0]?.text).toBe('TEAM HYPER');
    expect(texts[0]?.visible).toBe(true);
    expect(texts[0]?.x).toBe(640);
    expect(texts[0]?.y).toBeGreaterThan(360);
    expect(hyperBannerText(scene)).toBe('TEAM HYPER');
    handlers.get('update')?.[0]?.(0, HYPER_BANNER_MS + 1);
    expect(hyperBannerText(scene)).toBe('');
    expect(texts[0]?.visible).toBe(false);
    expect(handlers.get('update')?.length).toBe(0);
  });

  it('reuses one text for a second label and holds its age while paused', () => {
    const { scene, handlers, texts } = fakeScene();
    const sink = sinkOf(scene, true);
    sink.banner?.('HYPER x2');
    sink.banner?.('HYPER x3');
    expect(texts).toHaveLength(1);
    expect(handlers.get('update')?.length).toBe(1);
    handlers.get('update')?.[0]?.(0, 10_000);
    expect(hyperBannerText(scene)).toBe('HYPER x3');
  });

  it('holds its age while the super cut-in is up and runs after it clears', () => {
    const { scene, handlers } = fakeScene();
    const reg = new Map<string, unknown>([['tte.cut', true]]);
    (scene as unknown as { registry: unknown }).registry = reg;
    sinkOf(scene).banner?.('HYPER x2');
    handlers.get('update')?.[0]?.(0, 10_000);
    expect(hyperBannerText(scene)).toBe('HYPER x2');
    reg.set('tte.cut', false);
    handlers.get('update')?.[0]?.(0, HYPER_BANNER_MS + 1);
    expect(hyperBannerText(scene)).toBe('');
  });

  it('waits for the round banner lane: hidden and not aging while a round banner is up, then runs', () => {
    const { scene, handlers, texts } = fakeScene();
    const reg = new Map<string, unknown>([['tte.banner', true]]);
    (scene as unknown as { registry: unknown }).registry = reg;
    sinkOf(scene).banner?.('TEAM HYPER');
    handlers.get('update')?.[0]?.(0, 20);
    expect(texts[0]?.visible).toBe(false);
    handlers.get('update')?.[0]?.(0, 1000);
    expect(hyperBannerText(scene)).toBe('');
    reg.set('tte.banner', false);
    handlers.get('update')?.[0]?.(0, 20);
    expect(texts[0]?.visible).toBe(true);
    expect(hyperBannerText(scene)).toBe('TEAM HYPER');
    handlers.get('update')?.[0]?.(0, HYPER_BANNER_MS + 1);
    expect(hyperBannerText(scene)).toBe('');
  });

  it('cancelBanner takes it down at once, and the next call shows again (a rollback took the chain back)', () => {
    const { scene, handlers, texts } = fakeScene();
    const sink = sinkOf(scene);
    sink.banner?.('HYPER x2');
    sink.cancelBanner?.();
    expect(texts[0]?.visible).toBe(false);
    expect(hyperBannerText(scene)).toBe('');
    expect(handlers.get('update')).toEqual([]);
    sink.banner?.('HYPER x2');
    expect(texts[0]?.visible).toBe(true);
  });

  it('reduced motion draws it static: full alpha, no scale pop', () => {
    const { scene, texts } = fakeScene();
    sinkOf(scene, false, true).banner?.('HYPER x2');
    expect(texts[0]?.scale).toBe(1);
    expect(texts[0]?.alpha).toBe(1);
    expect(hyperBannerFrame(HYPER_BANNER_MS - 10, true)).toEqual({ alpha: 1, scale: 1 });
    expect(hyperBannerFrame(0, false).scale).toBeGreaterThan(1);
    expect(hyperBannerFrame(HYPER_BANNER_MS - 10, false).alpha).toBeLessThan(0.1);
  });
});
