import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { HudCombo, type HudComboDeps } from './hud-combo';
import type { ArcadeHudModel, ComboShown } from './arcade-hud';
import type { HudFlags } from './hud-ctx';
import { HUD_WIDTH } from './bars';
import { CHIP_RECTS_KEY, COMBO_RECTS_KEY } from './arcade-hud';
import { orbRect } from './magic-orbs-view';
import { ORB_RECTS_KEY } from './orb-clear';
import { JOIN_IN_ID } from '../app/join-in-screen';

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
    destroy: vi.fn(),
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

const deps = (pops: { x: number; y: number; w: number; h: number }[] = []): HudComboDeps => ({
  numbers: { popCount: pops.length, obstacles: pops, numberH: 40 } as unknown as HudComboDeps['numbers'],
  viewFrame: { x: 0, y: 0, w: 1280, h: 720 },
  benchCount: [0, 0],
  eachCeilText: () => undefined,
  arenaView: () => undefined,
});

const flags = { frameMs: 16 } as unknown as HudFlags;
const FRAME = { x: 0, y: 0, w: 1280, h: 720 };

/** A fresh counter on a fake scene (the constructor only stores its arguments and reads `deps.viewFrame`, so it can be built before any stubbing). */
function newHud(pops?: { x: number; y: number; w: number; h: number }[]): { hud: HudCombo; scene: Phaser.Scene; made: ReturnType<typeof fakeText>[] } {
  const { scene, made } = fakeScene();
  return { hud: new HudCombo(scene, flags, deps(pops)), scene, made };
}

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
    const { hud, made } = newHud();
    hud.placeAll(model(combo({ hits: 0, damage: 0 }), combo({ hits: 0, damage: 0 })), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]).toBeUndefined();
    expect(hud.texts[1]).toBeUndefined();
    expect(made).toHaveLength(0);
  });

  it('hides a counter that was showing once its side goes to zero hits', () => {
    const { hud } = newHud();
    hud.placeAll(model(combo(), combo({ hits: 0, damage: 0 })), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]?.visible).toBe(true);
    hud.placeAll(model(combo({ hits: 0, damage: 0 }), combo({ hits: 0, damage: 0 })), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]?.visible).toBe(false);
  });

  it('reads the hit and damage label, with damage rounded', () => {
    const { hud } = newHud();
    hud.placeAll(model(combo({ hits: 3, damage: 40.4 }), combo({ hits: 0, damage: 0 })), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]?.text).toBe('3 HITS\n40 DMG');
  });

  it('puts team 0 at the left margin and team 1 at the right margin, both on the counter row', () => {
    const { hud } = newHud();
    hud.placeAll(model(combo(), combo()), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[0]).toMatchObject({ x: MARGIN, y: 110 });
    expect(hud.texts[1]).toMatchObject({ x: HUD_WIDTH - MARGIN, y: 110 });
  });

  it('pulls team 1 left of a Pause button that would cover the counter, with an 8 px gap', () => {
    const { hud } = newHud();
    vi.stubGlobal('getComputedStyle', () => ({ display: 'block' }));
    vi.stubGlobal('document', {
      getElementById: (id: string) => (id === 'pauseButton'
        ? { getBoundingClientRect: () => ({ left: 1200, right: 1240, top: 10, bottom: 40 }) }
        : null),
    });
    hud.placeAll(model(combo(), combo()), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[1]?.x).toBe(1192);
  });

  it('ignores a fullscreen toggle at the foot of the arena (the training page puts it there)', () => {
    const { hud } = newHud();
    vi.stubGlobal('getComputedStyle', () => ({ display: 'block' }));
    vi.stubGlobal('document', {
      getElementById: (id: string) => (id === 'fullscreenToggle'
        ? { getBoundingClientRect: () => ({ left: 1232, right: 1276, top: 672, bottom: 716 }) }
        : null),
    });
    hud.placeAll(model(combo(), combo()), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[1]?.x).toBe(HUD_WIDTH - MARGIN);
  });

  it('keeps the plain right margin when the Pause button is hidden', () => {
    const { hud } = newHud();
    vi.stubGlobal('getComputedStyle', () => ({ display: 'none' }));
    vi.stubGlobal('document', {
      getElementById: (id: string) => (id === 'pauseButton'
        ? { getBoundingClientRect: () => ({ left: 1200, right: 1240, top: 10, bottom: 40 }) }
        : null),
    });
    hud.placeAll(model(combo(), combo()), undefined, FRAME, undefined, 1, false);
    expect(hud.texts[1]?.x).toBe(HUD_WIDTH - MARGIN);
  });
});

describe('HudCombo.placeComboText (anchored mode)', () => {
  it('switches to a centred, above-the-head origin when the combo is anchored to a victim', () => {
    const { hud } = newHud();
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
      const { hud } = newHud();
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
    const { hud } = newHud();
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

describe('HudCombo anchored follow, ceiling, published rects and cleanup', () => {
  const from = { x: 0, y: 0, w: 1280, h: 720 };
  const none = combo({ hits: 0, damage: 0 });
  const place = (hud: HudCombo, c0: ReturnType<typeof combo>, c1: ReturnType<typeof combo> = none): void => { hud.placeAll(model(c0, c1), from, FRAME, undefined, 1, false); };

  it('follows its anchor and stays inside the screen at both edges', () => {
    const at = (ax: number): { x: number; w: number } => {
      const { hud } = newHud();
      place(hud, combo({ anchored: true, ax, ay: 400 }));
      return { x: hud.texts[0]?.x ?? NaN, w: hud.texts[0]?.displayWidth ?? 0 };
    };
    expect(at(900).x).toBeGreaterThan(at(300).x);
    const left = at(2);
    const right = at(1278);
    expect(left.x - left.w / 2).toBeGreaterThanOrEqual(0);
    expect(right.x + right.w / 2).toBeLessThanOrEqual(1280);
  });

  it('publishes one origin-corrected rect per visible counter and truncates when they hide', () => {
    const { hud, scene } = newHud();
    place(hud, combo({ anchored: true, ax: 640, ay: 400 }));
    hud.publishRects();
    const t = hud.texts[0];
    const rects = scene.registry.get(COMBO_RECTS_KEY) as { x: number; y: number; w: number; h: number }[];
    expect(rects).toEqual([{ x: (t?.x ?? 0) - 30, y: (t?.y ?? 0) - 40, w: 60, h: 40 }]);
    place(hud, none);
    hud.publishRects();
    expect(scene.registry.get(COMBO_RECTS_KEY)).toHaveLength(0);
  });

  it('keeps an anchored counter off a status chip published to the ceiling', () => {
    const run = (chip: boolean): { y: number; h: number } => {
      const { hud, scene } = newHud();
      if (chip) scene.registry.set(CHIP_RECTS_KEY, [[{ x: 0, y: 0, w: 1280, h: 330 }]]);
      hud.buildCeil();
      place(hud, combo({ anchored: true, ax: 640, ay: 400 }));
      return { y: hud.texts[0]?.y ?? NaN, h: hud.texts[0]?.displayHeight ?? 0 };
    };
    const free = run(false);
    const capped = run(true);
    expect(free.y - free.h).toBeLessThan(330);
    expect(capped.y - capped.h).toBeGreaterThanOrEqual(330);
  });

  it('destroy destroys both texts, removes the published rects and forgets the placement', () => {
    const { hud, scene, made } = newHud();
    place(hud, combo({ anchored: true, ax: 640, ay: 400 }), combo());
    hud.publishRects();
    expect(made).toHaveLength(2);
    hud.destroy();
    for (const t of made) expect(t.destroy).toHaveBeenCalledTimes(1);
    expect(hud.texts).toEqual([]);
    expect(scene.registry.get(COMBO_RECTS_KEY)).toBeUndefined();
    place(hud, combo({ anchored: true, ax: 640, ay: 400 }));
    expect(made).toHaveLength(3);
  });
});

describe('HudCombo and the magic orbs', () => {
  const rows = [orbRect(0), orbRect(1)];
  const FROM = { x: 0, y: 0, w: 1280, h: 720 };
  /** Both counters' boxes; `anchored` puts each over a head at the top of the field, beside its orb row. */
  const place = (orbs: boolean, anchored: boolean): { x: number; y: number; w: number; h: number }[] => {
    const { hud, scene } = newHud();
    if (orbs) scene.registry.set(ORB_RECTS_KEY, rows);
    const at = (ax: number): ReturnType<typeof combo> => combo(anchored ? { anchored: true, ax, ay: 190, laneX: ax } : {});
    hud.placeAll(model(at(80), at(1200)), anchored ? FROM : undefined, FRAME, undefined, 1, true);
    return hud.texts.map((t) => ({ x: (t?.x ?? 0) - (t?.originX ?? 0) * 60, y: (t?.y ?? 0) - (t?.originY ?? 0) * 40, w: 60, h: 40 }));
  };
  const onOrbs = (b: { x: number; y: number; w: number; h: number }): boolean => rows.some((r) => b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y);

  it('with no orbs drawn the counters keep their places', () => {
    expect(place(false, false).map((b) => b.y)).toEqual([110, 110]);
    expect(place(false, true).every(onOrbs)).toBe(true);
  });

  it('an anchored counter is solved clear of the orbs', () => {
    expect(place(true, true).some(onOrbs)).toBe(false);
  });

  it('a counter that fits nowhere is drawn under the orbs and the numbers there, and in its old place with no orbs', () => {
    const stuck = (orbs: boolean): number => {
      const { hud, scene } = newHud([{ x: 0, y: 0, w: 1280, h: 250 }]);
      if (orbs) scene.registry.set(ORB_RECTS_KEY, rows);
      hud.placeAll(model(combo({ anchored: true, ax: 180, ay: 190, laneX: 180 }), combo({ hits: 0, damage: 0 })), FROM, FRAME, undefined, 1, true);
      return hud.texts[0]?.y ?? NaN;
    };
    expect(stuck(false)).toBe(160);
    expect(stuck(true)).toBe(250 + 6 + 40);
  });

  it('the fixed slot drops under the orbs', () => {
    expect(place(true, false).map((b) => b.y)).toEqual([150, 150]);
  });
});

describe('the "Press to join in" prompt and the anchored counter', () => {
  /** The prompt's page rect over a 1280 x 720 canvas at the page origin: centred, at the DOM's 14 % row. */
  const PROMPT = { left: 560, right: 720, top: 101, bottom: 149, width: 160, height: 48 };

  const stubPrompt = (visibility: string): void => {
    vi.stubGlobal('getComputedStyle', () => ({ display: 'block' }));
    vi.stubGlobal('document', {
      getElementById: (id: string) => (id === JOIN_IN_ID ? { style: { visibility }, getBoundingClientRect: () => PROMPT } : null),
    });
  };

  /** The counter's box (about the drawn size of "3 HITS / 40 DMG") for a victim at `ax`, `ay`, after the ceiling is rebuilt. */
  const counterBox = (reduced: boolean, ay = 150, ax = 640): { x: number; y: number; w: number; h: number } => {
    const { hud } = newHud();
    const c = combo({ anchored: true, ax, ay, laneX: ax });
    const none = combo({ hits: 0, damage: 0 });
    hud.placeAll(model(c, none), FRAME, FRAME, undefined, 1, reduced); // makes the text, then give it its drawn size
    const t = hud.texts[0];
    if (!t) throw new Error('no counter');
    Object.assign(t, { width: 130, height: 66, displayWidth: 130, displayHeight: 66 });
    hud.buildCeil();
    hud.placeAll(model({ ...c, serial: 2 }, none), FRAME, FRAME, undefined, 1, reduced);
    return { x: t.x - t.originX * t.width, y: t.y - t.originY * t.height, w: t.width, h: t.height };
  };

  const meetsPrompt = (b: { x: number; y: number; w: number; h: number }): boolean =>
    b.x < PROMPT.right && b.x + b.w > PROMPT.left && b.y < PROMPT.bottom && b.y + b.h > PROMPT.top;

  /** Victims round the top centre: several of their counters land on the prompt's rows when nothing stops them. */
  const SPOTS = [150, 250, 300].flatMap((y) => [560, 640, 720].map((x) => ({ x, y })));

  it.each([false, true])('keeps an anchored counter off the prompt (reduced motion %s)', (reduced) => {
    const covered = (): { x: number; y: number }[] => SPOTS.filter((p) => meetsPrompt(counterBox(reduced, p.y, p.x)));
    expect(covered().length).toBeGreaterThan(0); // the case under test: no prompt in the page, the counters sit on its rows
    stubPrompt('');
    expect(covered()).toEqual([]);
  });

  it('reads the prompt in HUD px when the canvas is scaled and offset on the page', () => {
    const { hud, scene } = newHud();
    const c = combo({ anchored: true, ax: 640, ay: 300, laneX: 640 });
    const none = combo({ hits: 0, damage: 0 });
    hud.placeAll(model(c, none), FRAME, FRAME, undefined, 1, true);
    const t = hud.texts[0];
    if (!t) throw new Error('no counter');
    Object.assign(t, { width: 130, height: 66, displayWidth: 130, displayHeight: 66 });
    // Half size, 100 px right and 50 px down on the page.
    Object.assign(scene.scale, { displaySize: { width: 640, height: 360 } });
    scene.game.canvas.getBoundingClientRect = () => ({ left: 100, top: 50, width: 640, height: 360, right: 740, bottom: 410 }) as DOMRect;
    vi.stubGlobal('getComputedStyle', () => ({ display: 'block' }));
    vi.stubGlobal('document', {
      getElementById: (id: string) => (id === JOIN_IN_ID ? { style: { visibility: '' }, getBoundingClientRect: () => ({ left: 380, right: 460, top: 100.5, bottom: 124.5, width: 80, height: 24 }) } : null),
    });
    hud.buildCeil();
    hud.placeAll(model({ ...c, serial: 2 }, none), FRAME, FRAME, undefined, 1, true);
    expect(meetsPrompt({ x: t.x - t.originX * t.width, y: t.y - t.originY * t.height, w: t.width, h: t.height })).toBe(false);
  });

  it('ignores the prompt while it is hidden under the super band', () => {
    const free = counterBox(true, 300);
    stubPrompt('hidden');
    expect(counterBox(true, 300)).toEqual(free);
  });
});
