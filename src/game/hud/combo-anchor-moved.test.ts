import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { HudCombo, type HudComboDeps } from './hud-combo';
import { ArcadeHudModel, CHIP_RECTS_KEY, COMBO_HOLD_MS, type HudRect } from './arcade-hud';
import type { HudFlags } from './hud-ctx';
import { newPlaceOut, newPlaceState, placeCombo, victimAnchor, type PlaceInput } from './combo-anchor';
import { arcadeHeroScale, type Box } from '../views/hero-scale';

// Moved from tests/e2e/combo-anchor.spec.ts (cases 1, 4 and 6): the anchor lies on the victim's head, the counter's head follows the
// camera projection at both widths, a frozen hold keeps its anchor, and in 2v2 the raised HUD ceiling still clamps the counter.

interface Txt { x: number; y: number; alpha: number; visible: boolean; scaleX: number; originX: number; originY: number; displayWidth: number; displayHeight: number; width: number; height: number; [k: string]: unknown }
function fakeText(): Txt {
  const t: Txt = {
    x: 0, y: 0, alpha: 1, visible: true, scaleX: 1, originX: 0, originY: 0, width: 60, height: 40, displayWidth: 60, displayHeight: 40,
    setDepth: () => t, setFontFamily: () => t, setColor: () => t, setStroke: () => t, setShadow: () => t, setText: () => t, setAlign: () => t,
    setOrigin: (x: number, y: number = x) => { t.originX = x; t.originY = y; return t; },
    setPosition: (x: number, y: number) => { t.x = x; t.y = y; return t; },
    setScale: (s: number) => { t.scaleX = s; return t; },
    setAlpha: (a: number) => { t.alpha = a; return t; },
    setVisible: (v: boolean) => { t.visible = v; return t; },
    destroy: () => undefined,
  };
  return t;
}

/** A hud with a fake scene of the given display width (1280 or 1680) and the matching HUD frame. */
function setup(width: number): { hud: HudCombo; reg: Map<string, unknown>; frame: HudRect } {
  let view: HudRect | undefined;
  const reg = new Map<string, unknown>();
  const rect = { left: 0, top: 0, width, height: 720, right: width, bottom: 720 };
  const scene = {
    add: { text: () => fakeText() },
    registry: { get: (k: string) => reg.get(k), set: (k: string, v: unknown) => reg.set(k, v), remove: (k: string) => reg.delete(k) },
    game: { canvas: { ...rect, getBoundingClientRect: () => rect } },
    scale: { width, height: 720, displaySize: { width, height: 720 } },
  } as unknown as Phaser.Scene;
  const frame: HudRect = { x: 0, y: 0, w: 1280, h: 720 };
  const deps: HudComboDeps = {
    numbers: { popCount: 0, obstacles: [], numberH: 40 } as unknown as HudComboDeps['numbers'],
    viewFrame: frame, benchCount: [0, 0], eachCeilText: () => undefined, arenaView: () => view,
  };
  const hud = new HudCombo(scene, { frameMs: 16 } as unknown as HudFlags, deps);
  views.set(hud, (v) => { view = v; });
  return { hud, reg, frame };
}
const views = new WeakMap<HudCombo, (v: HudRect) => void>();
const setView = (h: HudCombo, v: HudRect): void => { views.get(h)?.(v); };

beforeEach(() => {
  vi.stubGlobal('getComputedStyle', () => ({ display: 'none' }));
  vi.stubGlobal('document', { getElementById: () => null });
});
afterEach(() => { vi.unstubAllGlobals(); });

const liveModel = (ax: number, ay: number, laneX: number): ArcadeHudModel => {
  const m = new ArcadeHudModel();
  m.update(16, [2, 0], [20, 0]);
  m.anchorCombo(0, 1, ax, ay, laneX);
  return m;
};

/** The two camera views the e2e used (a 1280-wide and a 1680-wide framing) plus a panned one. */
const VIEWS: HudRect[] = [
  { x: 360, y: 40, w: 640, h: 360 },
  { x: 100, y: 0, w: 1120, h: 630 },
  { x: 700, y: 120, w: 800, h: 450 },
];

describe('combo anchor lies on the victim (e2e combo-anchor case 1)', () => {
  const box: Box = { x: 0, y: 0, w: 0, h: 0 };
  const out = { headX: 0, headY: 0, laneX: 0 };
  it('head x is inside the foe sim box and head y is at or above its top, for several sizes and spots', () => {
    for (const [x, y, w, h] of [[780, 380, 40, 80], [0, 380, 40, 80], [1840, 380, 40, 80], [900, 300, 60, 120], [500, 100, 30, 60]] as const) {
      const a = victimAnchor(x, x, y, y, w, h, 1, 1920, box, out);
      expect(a.headX).toBeGreaterThanOrEqual(x);
      expect(a.headX).toBeLessThanOrEqual(x + w);
      expect(a.headY).toBeLessThanOrEqual(y);
      expect(a.laneX).toBe(x + w / 2);
    }
    expect(arcadeHeroScale(80)).toBeGreaterThan(1);
  });
  for (const width of [1280, 1680]) {
    it(`the counter's head is the projected anchor within 1 px at ${String(width)} wide, whatever the camera view`, () => {
      for (const v of VIEWS) {
        const { hud, frame } = setup(width);
        setView(hud, v);
        const m = liveModel(v.x + v.w * 0.4, v.y + v.h * 0.5, v.x + v.w * 0.4);
        hud.placeAll(m, v, frame, undefined, 1, false);
        const c = hud.boxes(m)[0];
        expect(c?.mode).toBe('anchored');
        const exp = { x: frame.x + (((c?.ax ?? NaN) - v.x) / v.w) * frame.w, y: frame.y + (((c?.ay ?? NaN) - v.y) / v.h) * frame.h };
        expect(Math.abs((c?.headX ?? NaN) - exp.x)).toBeLessThanOrEqual(1);
        expect(Math.abs((c?.headY ?? NaN) - exp.y)).toBeLessThanOrEqual(1);
      }
    });
  }
});

describe('frozen hold keeps its anchor while the foe moves away (e2e combo-anchor case 6)', () => {
  it('after the combo ends the model ignores new anchors, and the counter still sits on the kept anchor', () => {
    const { hud, frame } = setup(1280);
    const v = VIEWS[0] as HudRect;
    setView(hud, v);
    const m = liveModel(v.x + 200, v.y + 150, v.x + 200);
    hud.placeAll(m, v, frame, undefined, 1, false);
    m.update(16, [0, 0], [0, 0]);
    expect(m.combos[0].live).toBe(false);
    expect(m.combos[0].hits).toBeGreaterThan(0);
    const { ax, ay } = m.combos[0];
    m.anchorCombo(0, 1, 1200, 200, 1200); // the foe moved away
    expect(m.combos[0]).toMatchObject({ ax, ay });
    for (let i = 0; i < 60; i++) hud.placeAll(m, v, frame, undefined, 1, false);
    const c = hud.boxes(m)[0];
    expect(c?.ax).toBe(ax);
    expect(c?.ay).toBe(ay);
    expect(c?.settled).toBe(true);
    // the camera moves too: the head follows the projection of the kept anchor
    const v2 = VIEWS[2] as HudRect;
    setView(hud, v2);
    for (let i = 0; i < 60; i++) hud.placeAll(m, v2, frame, undefined, 1, false);
    const after = hud.boxes(m)[0];
    const exp = { x: frame.x + ((ax - v2.x) / v2.w) * frame.w };
    expect(after?.ax).toBe(ax);
    expect(Math.abs((after?.headX ?? NaN) - exp.x)).toBeLessThanOrEqual(1);
    m.update(COMBO_HOLD_MS, [0, 0], [0, 0]);
    expect(m.combos[0].hits).toBe(0);
  });
});

describe('2v2 bench chips raise the HUD ceiling and the counter stays under it (e2e combo-anchor case 4)', () => {
  it('through HudCombo: ceiling above 120, natural top above it, drawn top at or below it', () => {
    const { hud, reg, frame } = setup(1280);
    const v = VIEWS[0] as HudRect;
    setView(hud, v);
    reg.set(CHIP_RECTS_KEY, [[{ x: 0, y: 0, w: 1280, h: 200 }]]);
    hud.buildCeil();
    const m = liveModel(v.x + 200, v.y + 20, v.x + 200); // a victim high on screen
    for (let i = 0; i < 60; i++) hud.placeAll(m, v, frame, undefined, 1, false);
    const c = hud.boxes(m)[0];
    expect(c?.ceil).toBeGreaterThan(120);
    expect((c?.base.y ?? 0) - (c?.h ?? 0)).toBeLessThan(c?.ceil ?? 0);
    expect(c?.y).toBeGreaterThanOrEqual((c?.ceil ?? 0) - 1);
  });
  it('placeCombo alone clamps below a ceiling rect for a head near the top', () => {
    const i: PlaceInput = {
      headX: 640, b0: 140, w: 120, h: 60, frame: { x: 0, y: 0, w: 1280, h: 720 }, ceilRects: [{ x: 0, y: 100, w: 1280, h: 100 }], ceilCount: 1,
      obstacles: [], count: 0, fresh: true, reduced: false, dtMs: 16,
    };
    const o = placeCombo(newPlaceState(), i, { x: 560, y: 150, w: 160, h: 60 }, newPlaceOut());
    expect(o.ceil).toBeGreaterThan(120);
    expect(i.b0 - i.h).toBeLessThan(o.ceil);
    expect(o.y - i.h).toBeGreaterThanOrEqual(o.ceil - 1);
  });
});
