import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { HudCombo, type HudComboDeps } from './hud-combo';
import type { ArcadeHudModel, ComboShown } from './arcade-hud';
import type { HudFlags } from './hud-ctx';
import { HUD_WIDTH } from './bars';

/** Left margin of the combo counters in HUD px (the module's COMBO_MARGIN). */
const MARGIN = 24;

/** A text object stub: every setter the counter calls returns the stub and records the value it was given. */
function fakeText(): Record<string, unknown> & { x: number; y: number; alpha: number; visible: boolean; scaleX: number; originX: number; originY: number; text: string; width: number; height: number; displayWidth: number; displayHeight: number } {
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
    destroy() { /* no-op */ },
  };
  return t;
}

function fakeScene(): { scene: Phaser.Scene; made: ReturnType<typeof fakeText>[] } {
  const made: ReturnType<typeof fakeText>[] = [];
  const store = new Map<string, unknown>();
  const scene = {
    add: { text: () => { const t = fakeText(); made.push(t); return t; } },
    registry: { get: (k: string) => store.get(k), set: (k: string, v: unknown) => store.set(k, v), remove: (k: string) => store.delete(k) },
    game: { canvas: { left: 0, top: 0, width: 1280, height: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720, right: 1280, bottom: 720 }) } },
    scale: { width: 1280, height: 720, displaySize: { width: 1280, height: 720 } },
  };
  return { scene: scene as unknown as Phaser.Scene, made };
}

const deps = (): HudComboDeps => ({
  numbers: { popCount: 0, obstacles: [], numberH: 40 } as unknown as HudComboDeps['numbers'],
  viewFrame: { x: 0, y: 0, w: 1280, h: 720 },
  benchCount: [0, 0],
  eachCeilText: () => undefined,
  arenaView: () => undefined,
});

const flags = { frameMs: 16 } as unknown as HudFlags;
const FRAME = { x: 0, y: 0, w: 1280, h: 720 };

/** A combo that is live, has a settled pop (no scale) and is fully opaque. */
const combo = (over: Partial<ComboShown & { anchored: boolean; ax: number; ay: number; laneX: number }> = {}): ComboShown & { anchored: boolean; ax: number; ay: number; laneX: number } => ({
  hits: 3, damage: 40, hold: 300, pop: 1e9, live: true, serial: 1, anchored: false, ax: 0, ay: 0, laneX: 0, ...over,
} as ComboShown & { anchored: boolean; ax: number; ay: number; laneX: number });

const model = (c0: ReturnType<typeof combo>, c1: ReturnType<typeof combo>): ArcadeHudModel => ({ combos: [c0, c1] }) as unknown as ArcadeHudModel;

beforeEach(() => {
  // No Pause button or fullscreen toggle in the page by default (the node test env has no DOM).
  vi.stubGlobal('getComputedStyle', () => ({ display: 'none' }));
  vi.stubGlobal('document', { getElementById: () => null });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('HudCombo.placeComboText (band mode, no anchor)', () => {
  it('creates no text and places nothing for a side with no hits', () => {
    const { scene, made } = fakeScene();
    const hud = new HudCombo(scene, flags, deps());
    hud.placeAll(model(combo({ hits: 0, damage: 0 }), combo({ hits: 0, damage: 0 })), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]).toBeUndefined();
    expect(hud.texts[1]).toBeUndefined();
    expect(made).toHaveLength(0);
  });

  it('hides a counter that was showing once its side goes to zero hits', () => {
    const { scene } = fakeScene();
    const hud = new HudCombo(scene, flags, deps());
    hud.placeAll(model(combo(), combo({ hits: 0, damage: 0 })), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]?.visible).toBe(true);
    hud.placeAll(model(combo({ hits: 0, damage: 0 }), combo({ hits: 0, damage: 0 })), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]?.visible).toBe(false);
  });

  it('reads the hit and damage label, with damage rounded', () => {
    const { scene } = fakeScene();
    const hud = new HudCombo(scene, flags, deps());
    hud.placeAll(model(combo({ hits: 3, damage: 40.4 }), combo({ hits: 0, damage: 0 })), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]?.text).toBe('3 HITS\n40 DMG');
  });

  it('puts team 0 at the left margin and team 1 at the right margin, both on the counter row', () => {
    const { scene } = fakeScene();
    const hud = new HudCombo(scene, flags, deps());
    hud.placeAll(model(combo(), combo()), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]).toMatchObject({ x: MARGIN, y: 110 });
    expect(hud.texts[1]).toMatchObject({ x: HUD_WIDTH - MARGIN, y: 110 });
  });

  it('pulls team 1 left of a Pause button that would cover the counter, with an 8 px gap', () => {
    const { scene } = fakeScene();
    vi.stubGlobal('getComputedStyle', () => ({ display: 'block' }));
    vi.stubGlobal('document', {
      getElementById: (id: string) => (id === 'pauseButton'
        ? { getBoundingClientRect: () => ({ left: 1200, right: 1240, top: 10, bottom: 40 }) }
        : null),
    });
    const hud = new HudCombo(scene, flags, deps());
    hud.placeAll(model(combo(), combo()), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[1]?.x).toBe(1192);
  });

  it('keeps the plain right margin when the Pause button is hidden', () => {
    const { scene } = fakeScene();
    vi.stubGlobal('getComputedStyle', () => ({ display: 'none' }));
    vi.stubGlobal('document', {
      getElementById: (id: string) => (id === 'pauseButton'
        ? { getBoundingClientRect: () => ({ left: 1200, right: 1240, top: 10, bottom: 40 }) }
        : null),
    });
    const hud = new HudCombo(scene, flags, deps());
    hud.placeAll(model(combo(), combo()), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[1]?.x).toBe(HUD_WIDTH - MARGIN);
  });
});

describe('HudCombo.placeComboText (anchored mode)', () => {
  it('switches to a centred, above-the-head origin when the combo is anchored to a victim', () => {
    const { scene } = fakeScene();
    const hud = new HudCombo(scene, flags, deps());
    const from = { x: 0, y: 0, w: 1280, h: 720 };
    hud.placeAll(model(combo({ anchored: true, ax: 640, ay: 400 }), combo({ hits: 0, damage: 0 })), from, FRAME, undefined, 1, false);
    const t = hud.texts[0];
    expect(t?.visible).toBe(true);
    expect(t?.originX).toBe(0.5);
    expect(t?.originY).toBe(1);
    expect(t?.x).toBeGreaterThanOrEqual(0);
    expect(t?.x).toBeLessThanOrEqual(1280);
    expect(t?.y).toBeLessThan(400);
  });

  it('stays clear of a tutorial prompt rect published to the hudAvoid slot', () => {
    const run = (avoid: { x: number; y: number; w: number; h: number }[][] | undefined): { x: number; y: number; w: number; h: number } => {
      const { scene } = fakeScene();
      const hud = new HudCombo(scene, flags, deps());
      const from = { x: 0, y: 0, w: 1280, h: 720 };
      hud.placeAll(model(combo({ anchored: true, ax: 640, ay: 400 }), combo({ hits: 0, damage: 0 })), from, FRAME, avoid, 1, false);
      const t = hud.texts[0];
      const w = t?.displayWidth ?? 0;
      const h = t?.displayHeight ?? 0;
      return { x: (t?.x ?? 0) - w / 2, y: (t?.y ?? 0) - h, w, h };
    };
    const free = run(undefined);
    // Tutorial card (slot 2) sitting exactly on the free spot.
    const card = { x: free.x - 10, y: free.y - 10, w: free.w + 20, h: free.h + 20 };
    const hit = run([[], [], [card]]);
    const overlaps = (a: typeof card, b: typeof card): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    expect(overlaps(free, card)).toBe(true);
    expect(overlaps(hit, card)).toBe(false);
  });

  it('falls back to the band slot at full alpha when stuck under a tutorial card', () => {
    const { scene } = fakeScene();
    const hud = new HudCombo(scene, flags, deps());
    const from = { x: 0, y: 0, w: 1280, h: 720 };
    const wall = { x: -500, y: -500, w: 2400, h: 2400 };
    hud.placeAll(model(combo({ anchored: true, ax: 640, ay: 400 }), combo({ hits: 0, damage: 0 })), from, FRAME, [[], [], [wall]], 1, false);
    const t = hud.texts[0];
    expect(t?.visible).toBe(true);
    expect(t?.originX).toBe(0);
    expect(t?.x).toBe(MARGIN);
    expect(t?.alpha).toBeGreaterThan(0.9);
  });
});
