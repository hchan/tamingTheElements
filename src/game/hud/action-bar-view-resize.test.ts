import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { RoundPhase, type RenderActionBar, type RenderView } from '@core/index';
import { ActionBarView } from './action-bar-view';

/** A stand-in game object: keeps what the sizes and visibility need, every other method chains and does nothing. */
interface Fake {
  text: string;
  visible: boolean;
  /** Font size: the style's, then the last setFontSize. */
  px: number;
}

function fake(style?: { fontSize?: string }): Fake {
  const o = { text: '', visible: true, px: parseFloat(style?.fontSize ?? '0'), x: 0, y: 0, scaleX: 1, width: 10, height: 10, texture: { key: '' }, frame: { name: '' } };
  const keep: Record<string, (v: never) => void> = {
    setText: (v: string) => { o.text = v; },
    setVisible: (v: boolean) => { o.visible = v; },
    setFontSize: (v: number) => { o.px = v; },
  };
  const proxy: Fake = new Proxy(o, {
    get: (t, key: string) => (key in t ? t[key as keyof typeof t] : (v: never) => { keep[key]?.(v); return proxy; }),
  });
  return proxy;
}

function rig(bar: RenderActionBar, styled: boolean, arcade?: unknown) {
  const displaySize = { width: 1280 };
  let hover: ((p: { x: number; y: number; worldX: number; worldY: number }) => void) | undefined;
  const scene = {
    game: { canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280 }) }, registry: { get: () => undefined } },
    scale: { width: 1280, height: 720, displaySize },
    cameras: { main: { zoom: 1, scrollX: 0, scrollY: 0, width: 1280, height: 720 } },
    add: { graphics: () => fake(), image: () => fake(), text: (_x: number, _y: number, _t: string, style?: { fontSize?: string }) => fake(style) },
    textures: { exists: () => true, get: () => ({ has: () => true }) },
    input: { on: (e: string, f: typeof hover) => { if (e === 'pointermove') hover = f; }, off: () => undefined },
  } as unknown as Phaser.Scene;
  const view = { tick: 100, forEachCharacter: (f: (c: { team: number; sprite: string }) => void) => { f({ team: 1, sprite: 'air' }); }, actionBar: () => bar, arcade: () => arcade, forEachStatus: () => undefined } as unknown as RenderView;
  const v = new ActionBarView(scene, view, () => undefined, 0, undefined, styled);
  const words = v as unknown as { texts: Fake[]; notes: Fake[]; tipText?: Fake; stunText?: Fake; hint?: Fake };
  return {
    v, words,
    resize: (width: number): void => { displaySize.width = width; },
    /** Points at the first slot, so its tooltip shows. */
    point: (): void => {
      const s = v.currentSlots[0];
      const x = (s?.x ?? 0) + 1;
      const y = (s?.y ?? 0) + 1;
      hover?.({ x, y, worldX: x, worldY: y });
    },
  };
}

const bar: RenderActionBar = {
  tick: 5,
  abilities: [{ sprite: 'adrenaline', readyTick: 0, cooldownTicks: 50 }],
  capture: { sprite: 'air', readyTick: 0, cooldownTicks: 10, capturable: true },
  swaps: [], swapReadyTick: 0, swapCooldownTicks: 250, trap: undefined, elemental: undefined,
};

describe('action bar words and the window size (hud-text-after-resize-1229)', () => {
  it('re-sizes the key, note, tooltip, stun line and hint on the dressed bar, 1280 to 640 and back', () => {
    const arcade = {
      meter: [0, 0], weatherCharge: [0, 0], active: (t: number) => (t === 0 ? 1 : -1), heroId: () => 'pax', guard: () => 0, guarding: () => false, dashIn: () => 0, chargeIn: () => 0, phase: RoundPhase.fight, stunned: () => true, runBreakReady: () => false, stunLeft: () => 30, swapBlock: () => 0, rooted: () => false,
    };
    const r = rig(bar, true, arcade);
    const sizes = (): Record<string, number | undefined> => {
      r.v.update();
      r.point();
      r.v.update();
      const w = r.words;
      expect([w.tipText?.visible, w.stunText?.visible, w.hint?.visible]).toEqual([true, true, true]);
      return { key: w.texts[0]?.px, note: w.notes[0]?.px, tip: w.tipText?.px, stun: w.stunText?.px, hint: w.hint?.px };
    };
    const wide = { key: 13, note: 14, tip: 16, stun: 26, hint: 17 };
    expect(sizes()).toEqual(wide);
    r.resize(640);
    expect(sizes()).toEqual({ key: 18, note: 20, tip: 23, stun: 36, hint: 24 });
    r.resize(1280);
    expect(sizes()).toEqual(wide);
    r.v.destroy();
  });

  it('re-sizes the plain slot label, 1280 to 640 and back', () => {
    const r = rig(bar, false);
    const size = (): number | undefined => { r.v.update(); return r.words.texts[0]?.px; };
    expect(size()).toBe(16);
    r.resize(640);
    expect(size()).toBe(23);
    r.resize(1280);
    expect(size()).toBe(16);
    r.v.destroy();
  });
});
