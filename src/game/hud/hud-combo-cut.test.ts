import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { HudCombo, type HudComboDeps } from './hud-combo';
import type { ArcadeHudModel, ComboShown } from './arcade-hud';
import type { HudFlags } from './hud-ctx';
import { CUT_BAND_KEY } from './cut-numbers';

// Moved from tests/e2e/combo-super-cutin.spec.ts (qa-r125): the combo counter is hidden (alpha 0) where it overlaps the super cut-in band.
// The band is published under CUT_BAND_KEY by the super view (super-view-parts.showBand, see super-view-parts-cutband.test.ts).

function fakeText() {
  const t = {
    x: 0, y: 0, alpha: 1, visible: true, scaleX: 1, originX: 0, originY: 0, text: '', width: 60, height: 40, displayWidth: 60, displayHeight: 40,
    setDepth() { return t; },
    setFontFamily() { return t; },
    setColor() { return t; },
    setStroke() { return t; },
    setShadow() { return t; },
    setText(s: string) { t.text = s; return t; },
    setOrigin(x: number, y: number = x) { t.originX = x; t.originY = y; return t; },
    setAlign() { return t; },
    setPosition(x: number, y: number) { t.x = x; t.y = y; return t; },
    setScale(s: number) { t.scaleX = s; return t; },
    setAlpha(a: number) { t.alpha = a; return t; },
    setVisible(v: boolean) { t.visible = v; return t; },
    destroy: vi.fn(),
  };
  return t;
}

function newHud(): { hud: HudCombo; store: Map<string, unknown> } {
  const store = new Map<string, unknown>();
  const scene = {
    add: { text: () => fakeText() },
    registry: { get: (k: string) => store.get(k), set: (k: string, v: unknown) => store.set(k, v), remove: (k: string) => store.delete(k) },
    game: { canvas: { left: 0, top: 0, width: 1280, height: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720, right: 1280, bottom: 720 }) } },
    scale: { width: 1280, height: 720, displaySize: { width: 1280, height: 720 } },
  } as unknown as Phaser.Scene;
  const deps: HudComboDeps = {
    numbers: { popCount: 0, obstacles: [], numberH: 40 } as unknown as HudComboDeps['numbers'],
    viewFrame: { x: 0, y: 0, w: 1280, h: 720 },
    benchCount: [0, 0],
    eachCeilText: () => undefined,
    arenaView: () => undefined,
  };
  return { hud: new HudCombo(scene, { frameMs: 16 } as unknown as HudFlags, deps), store };
}

const FRAME = { x: 0, y: 0, w: 1280, h: 720 };
const live = (over: Record<string, unknown> = {}): ComboShown => ({ hits: 3, damage: 40, hold: 300, pop: 1e9, live: true, serial: 1, anchored: false, ax: 0, ay: 0, laneX: 0, ...over }) as unknown as ComboShown;
const none = live({ hits: 0, damage: 0 });
const model = (a: ComboShown, b: ComboShown): ArcadeHudModel => ({ combos: [a, b] }) as unknown as ArcadeHudModel;

beforeEach(() => {
  vi.stubGlobal('getComputedStyle', () => ({ display: 'none' }));
  vi.stubGlobal('document', { getElementById: () => null });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('HudCombo hides a counter over the super cut-in band', () => {
  it('band mode: the counter row (y 110..150) is hidden by a band over it, kept by one clear of it', () => {
    const { hud, store } = newHud();
    hud.placeAll(model(live(), none), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]?.alpha).toBe(1);
    store.set(CUT_BAND_KEY, { top: 120, bottom: 200 });
    hud.placeAll(model(live(), none), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]?.alpha).toBe(0);
    store.set(CUT_BAND_KEY, { top: 150, bottom: 230 }); // starts exactly where the counter ends: no overlap
    hud.placeAll(model(live(), none), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]?.alpha).toBe(1);
    store.delete(CUT_BAND_KEY);
    hud.placeAll(model(live(), none), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]?.alpha).toBe(1);
  });

  it('anchored mode: a band straddling the placed counter hides it, one far away does not', () => {
    const { hud, store } = newHud();
    const from = { x: 0, y: 0, w: 1280, h: 720 };
    const anchored = live({ anchored: true, ax: 640, ay: 400 });
    hud.placeAll(model(anchored, none), from, FRAME, undefined, 1, false);
    const t = hud.texts[0];
    const bottom = t?.y ?? 0; // origin (0.5, 1): y is the bottom edge
    const top = bottom - (t?.displayHeight ?? 0);
    store.set(CUT_BAND_KEY, { top: top - 5, bottom: top + 5 });
    hud.placeAll(model(anchored, none), from, FRAME, undefined, 1, false);
    expect(hud.texts[0]?.alpha).toBe(0);
    store.set(CUT_BAND_KEY, { top: bottom + 50, bottom: bottom + 100 });
    hud.placeAll(model(anchored, none), from, FRAME, undefined, 1, false);
    expect(hud.texts[0]?.alpha).toBeGreaterThan(0);
  });
});
