import type Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POP_RECTS_KEY } from '../hud/arcade-hud';
import { DAMAGE_NUMBERS_KEY } from '../platform/damage-numbers-setting';
import { SUPER_FLASH_MS } from './hit-feel';
import { createShockLayer } from './shock-view';

const NUMERIC: Record<string, number> = { x: 0, y: 0, alpha: 1, displayWidth: 60, displayHeight: 40, originX: 0.5, originY: 0.5, width: 60, height: 40 };

type Obj = Record<string, unknown>;

/** A scene stub that records the texts and rectangles made and lets a test run the layer's update listener. */
function fakeScene(): { scene: Phaser.Scene; reg: Map<string, unknown>; texts: Obj[]; rects: Obj[]; tick: (ms: number) => void } {
  const reg = new Map<string, unknown>();
  const texts: Obj[] = [];
  const rects: Obj[] = [];
  let update: ((time: number, delta: number) => void) | undefined;
  const make = (into: Obj[]): unknown => {
    const o: Obj = { text: '', visible: true, ...NUMERIC };
    into.push(o);
    const chain = new Proxy(o, {
      get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => {
        if (k === 'setText') t['text'] = a[0];
        if (k === 'setVisible') t['visible'] = a[0];
        return chain;
      }),
    });
    return chain;
  };
  const scene = {
    add: { text: () => make(texts), rectangle: () => make(rects), graphics: () => make([]) },
    registry: { get: (k: string) => reg.get(k), set: (k: string, v: unknown) => reg.set(k, v), remove: (k: string) => reg.delete(k) },
    events: { on: (_e: string, f: typeof update) => { update = f; }, off: () => { update = undefined; }, once: () => undefined },
    scale: { width: 1280, height: 720 },
    cameras: { main: { zoom: 1, scrollX: 0, scrollY: 0, width: 1280, height: 720 } },
  } as unknown as Phaser.Scene;
  return { scene, reg, texts, rects, tick: (ms) => update?.(0, ms) };
}

const setting = (value: string): void => {
  vi.stubGlobal('localStorage', { getItem: (k: string) => (k === DAMAGE_NUMBERS_KEY ? value : null) });
};

describe('Settings "Show damage numbers" and the shock layer (damage-number-setting-hides-all-1227)', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('off: no gold Super number and no white pop is made, and nothing is left for other text to dodge', () => {
    setting('off');
    const { scene, reg, texts } = fakeScene();
    const layer = createShockLayer(scene, () => false);
    layer.superHit(400, 300, 60, 0.15, true, false);
    layer.pop(900, 300, 12, 38);
    expect(texts).toHaveLength(0);
    expect(layer.state()).toMatchObject({ superNumbers: 0, pops: 0 });
    expect(reg.get(POP_RECTS_KEY) ?? []).toEqual([]);
  });

  it('off: the Super pulse still shows and fades out, and the ring still plays', () => {
    setting('off');
    const { scene, rects, tick } = fakeScene();
    const layer = createShockLayer(scene, () => false);
    layer.superHit(400, 300, 60, 0.15, true, false);
    expect(rects).toHaveLength(1);
    expect(rects[0]?.['visible']).toBe(true);
    tick(SUPER_FLASH_MS);
    expect(rects[0]?.['visible']).toBe(false);
    layer.ring(400, 300, 0xff0000, 2);
    expect(layer.state().rings).toBe(1);
  });

  it('on: the gold number and the white pop are made as before', () => {
    setting('on');
    const { scene, texts, rects } = fakeScene();
    const layer = createShockLayer(scene, () => false);
    layer.superHit(400, 300, 60, 0.15, true, false);
    layer.pop(900, 300, 12, 38);
    expect(texts.map((t) => t['text'])).toEqual(['60', '12']);
    expect(rects).toHaveLength(1);
    expect(layer.state()).toMatchObject({ superNumbers: 1, pops: 1 });
  });
});
